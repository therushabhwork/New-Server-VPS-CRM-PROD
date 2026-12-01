import * as XLSX from 'xlsx'
import { leadApi } from '../services/leadApi'
import { dealApi } from '../services/dealApi'
import { quotationApi } from '../services/quotationApi'
import { authService } from '../services/authService'
import {
  GROUP_ACCOUNTS_COLUMNS,
  getColumnTextValue,
} from '../features/adminAccounts/config/accountBoardColumns'
import {
  getCrmOwnerCode,
  isSameCrmOwner,
} from '../features/users/crmUserDirectory'

/**
 * Checks whether the current user is Rajeshree (used to grant Excel export icon
 * on My Accounts and Deals View exclusively for Rajeshree among non-admin users).
 */
export const isRajeshreeUser = (user) => {
  if (!user) return false
  const identityValues = [
    user.name,
    user.username,
    user.ownerDisplayName,
    user.email,
  ]
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)

  return identityValues.some((value) => value.includes('rajeshree'))
}

/**
 * Normalizes string values for case-insensitive matching.
 */
const normalizeMatchValue = (value) =>
  String(value || '').trim().toLowerCase()

/**
 * Resolves Quotation Owner Name from a quotation record, inspecting all candidate fields
 * with fallback to user directory by userId/createdBy.
 */
const getQuotationOwnerNameFromRecord = (quotation = {}, availableUsers = []) => {
  const rawOwner = quotation.selectedAccountOwner
    || quotation.data?.selectedAccountOwner
    || quotation.quotationOwnerName
    || quotation.quotationOwner
    || quotation.createdByName
    || quotation.ownerName
    || quotation.addedByName
    || quotation.data?.quotationOwnerName
    || quotation.data?.quotationOwner
    || ''
  if (rawOwner && String(rawOwner).trim()) {
    return String(rawOwner).trim()
  }

  const userId = String(quotation.userId || quotation.createdBy || quotation.data?.userId || quotation.data?.createdBy || '').trim()
  if (!userId) return ''

  const matchedUser = (availableUsers || []).find((entry) => (
    [entry.id, entry._id, entry.legacyId].some((candidate) => String(candidate || '') === userId)
  ))
  return String(matchedUser?.name || matchedUser?.username || matchedUser?.email || '').trim()
}

/**
 * Resolves Quotation Number from a quotation record.
 */
const getQuotationNumberFromRecord = (quotation = {}) => (
  String(
    quotation.quoteNumber
    || quotation.quotationNumber
    || quotation.data?.quoteNumber
    || quotation.data?.quotationNumber
    || ''
  ).trim()
)

const resolveLeadProjectName = (account = {}) => {
  const raw = account.raw || account.data || account || {}
  const formData = account.formData || raw.formData || {}
  const candidates = [
    account.projectName,
    account.dealName,
    formData.projectName,
    formData['Project Name'],
    formData.dealName,
    formData['Deal Name'],
    raw.projectName,
    raw.dealName,
    raw.formData?.projectName,
    raw.formData?.['Project Name'],
    raw.formData?.dealName,
    raw.formData?.['Deal Name'],
    raw.company,
  ]
  const match = candidates.find((val) => typeof val === 'string' && val.trim())
  return normalizeMatchValue(match || '')
}

const resolveQuotationProjectName = (quotation = {}) => {
  const data = quotation.data || {}
  const candidates = [
    quotation.projectName,
    quotation.title,
    quotation.dealName,
    data.projectName,
    data.quotationSubject,
    data.dealName,
  ]
  const match = candidates.find((val) => typeof val === 'string' && val.trim())
  return normalizeMatchValue(match || '')
}

/**
 * Computes a similarity score between a quotation and an account/lead,
 * exactly matching the algorithm in MyGroupAccountsPage.jsx.
 */
const getQuotationScoreForAccount = (quotation = {}, account = {}) => {
  const raw = account.raw || account || {}

  const qDealId = String(quotation.dealId || quotation.data?.dealId || quotation.selectedDealId || '').trim()
  const aDealId = String(account.dealId || account.convertedDealId || raw.dealId || raw.convertedDealId || '').trim()

  const qCustId = String(quotation.customerId || quotation.accountId || quotation.selectedAccountId || quotation.data?.selectedAccountId || '').trim()
  const aCustId = String(account.id || account._id || raw.id || raw._id || '').trim()

  const qProj = resolveQuotationProjectName(quotation)
  const aProj = resolveLeadProjectName(account)

  let score = 0
  if (qDealId && aDealId && qDealId === aDealId) score += 100
  if (qCustId && aCustId && qCustId === aCustId) score += 50
  if (qProj && aProj && qProj === aProj) score += 40

  return score
}

/**
 * Automatically calculates column widths (wch) based on header and cell content length,
 * adding comfortable visual padding so that columns auto-stretch when opened in Excel.
 */
const calculateAutoFitColumnWidths = (rows = []) => {
  if (!rows || rows.length === 0) return []
  const colKeys = Object.keys(rows[0] || {})

  return colKeys.map((key) => {
    let maxLength = String(key || '').trim().length
    for (let i = 0; i < rows.length; i++) {
      const cellVal = rows[i][key]
      if (cellVal !== null && cellVal !== undefined) {
        const str = String(cellVal).trim()
        if (str.length > maxLength) {
          maxLength = str.length
        }
      }
    }
    // Add +4 characters padding, clamped between min 12 and max 65
    return { wch: Math.min(Math.max(maxLength + 4, 12), 65) }
  })
}

/**
 * Strict per-user ownership check across User ID, Owner Code, Name, and Email ID.
 * Ensures isolated user exports contain zero cross-owner data.
 */
const isRecordOwnedByUser = (record = {}, user = null) => {
  if (!user || !record) return false
  const target = record.rawDeal || record.raw || record.data || record

  const currentUserId = String(user.id || user._id || '').trim()
  const currentOwnerCode = String(user.ownerCode || getCrmOwnerCode(user.name) || '').trim().toLowerCase()
  const currentUserNames = [user.name, user.username, user.ownerDisplayName]
    .map((val) => String(val || '').trim().toLowerCase())
    .filter(Boolean)
  const currentUserEmail = String(user.email || user.mail || '').trim().toLowerCase()

  // 1. User ID match
  const recordUserIds = [
    target.userId,
    target.ownerUserId,
    target.ownerId,
    target.assignedTo,
    target.assignedUserId,
    target.createdBy,
    record.userId,
    record.ownerUserId,
    record.ownerId,
    record.assignedTo,
    record.createdBy,
  ].map((val) => String(val || '').trim()).filter(Boolean)
  if (currentUserId && recordUserIds.some((id) => id === currentUserId)) {
    return true
  }

  // 2. Owner Code match
  const recordOwnerCodes = [
    target.ownerCode,
    target.accountOwnerCode,
    target.dealOwnerCode,
    record.ownerCode,
    record.accountOwnerCode,
    record.dealOwnerCode,
  ].map((val) => String(val || '').trim().toLowerCase()).filter(Boolean)
  if (currentOwnerCode && recordOwnerCodes.some((code) => code === currentOwnerCode)) {
    return true
  }

  // 3. Name match
  const recordOwnerNames = [
    target.accountOwner,
    target.accountOwnerName,
    target.dealOwner,
    target.dealOwnerDisplay,
    target.ownerName,
    target.assignedUserName,
    target.addedBy,
    target.addedByName,
    target.createdByName,
    record.accountOwner,
    record.accountOwnerName,
    record.dealOwner,
    record.dealOwnerDisplay,
    record.ownerName,
    record.assignedUserName,
    record.addedBy,
    record.addedByName,
    record.createdByName,
  ].filter(Boolean)
  if (currentUserNames.length > 0 && recordOwnerNames.some((candidate) => {
    const norm = String(candidate).trim().toLowerCase()
    return currentUserNames.includes(norm) || (user.name && isSameCrmOwner(candidate, user.name))
  })) {
    return true
  }

  // 4. Email ID match
  const recordEmails = [
    target.ownerEmail,
    target.userEmail,
    target.createdByEmail,
    target.accountOwnerEmail,
    target.dealOwnerEmail,
    record.ownerEmail,
    record.userEmail,
    record.createdByEmail,
    record.accountOwnerEmail,
    record.dealOwnerEmail,
  ].map((val) => String(val || '').trim().toLowerCase()).filter(Boolean)
  if (currentUserEmail && recordEmails.some((email) => email === currentUserEmail)) {
    return true
  }

  return false
}

/**
 * Enterprise CRM utility to download data from MongoDB leads, deals, and quotations collections
 * into an Excel (.xlsx) file, mirroring the frontend column structure and formatters.
 *
 * @param {Object} options
 * @param {'accounts' | 'deals'} options.primary - Which sheet should be Sheet 1 in the workbook.
 * @param {Object|null} options.user - Logged-in user context for isolated per-user filtering.
 */
export const exportAllAccountsAndDealsWorkbook = async ({ primary = 'accounts', user = null } = {}) => {
  // 1. Concurrently fetch full data from MongoDB leads, deals, and quotations collections
  const [leads, deals, quotations] = await Promise.all([
    leadApi.getLeads().catch((err) => {
      console.warn('Failed to fetch leads from MongoDB for export:', err)
      return []
    }),
    dealApi.getDeals().catch((err) => {
      console.warn('Failed to fetch deals from MongoDB for export:', err)
      return []
    }),
    quotationApi.getQuotations().catch((err) => {
      console.warn('Failed to fetch quotations from MongoDB for export:', err)
      return []
    }),
  ])

  const isAdminUser = Boolean(user && (user.role === 'admin' || user.role === 'super_admin'))
  const shouldScopeToUser = Boolean(user && !isAdminUser)
  const scopedLeads = shouldScopeToUser
    ? (leads || []).filter((lead) => isRecordOwnedByUser(lead, user))
    : (leads || [])
  const scopedDeals = shouldScopeToUser
    ? (deals || []).filter((deal) => isRecordOwnedByUser(deal, user))
    : (deals || [])

  const ownerIdentityParts = shouldScopeToUser
    ? [
        user.name || user.ownerDisplayName || user.username || '',
        user.email || user.mail || '',
        user.ownerCode || getCrmOwnerCode(user.name) || '',
      ].filter(Boolean)
    : []
  const scopeLabel = shouldScopeToUser
    ? `Owner: ${ownerIdentityParts.join(' | ')}`
    : 'All Owners'

  // Get available users for resolving quotation userId to real name
  const availableUsers = (typeof authService?.getAvailableUsers === 'function' ? authService.getAvailableUsers() : []) || []

  // 2. Build multi-attribute quotation lookups for Deals
  const quotationOwnerByDealId = {}
  const quotationNumberByDealId = {}
  const quotationOwnerByDealNumber = {}
  const quotationNumberByDealNumber = {}
  const quotationOwnerByCustomer = {}
  const quotationNumberByCustomer = {}
  const quotationOwnerByProject = {}
  const quotationNumberByProject = {}

  ;(quotations || []).forEach((q) => {
    const owner = getQuotationOwnerNameFromRecord(q, availableUsers)
    const num = getQuotationNumberFromRecord(q)

    const dealIds = [
      q.dealId,
      q.selectedDealId,
      q.linkedDealId,
      q.sourceDealId,
      q.data?.dealId,
      q.data?.selectedDealId,
      q.data?.linkedDealId,
    ]
    dealIds.forEach((did) => {
      const key = String(did || '').trim()
      if (key) {
        if (owner && !quotationOwnerByDealId[key]) quotationOwnerByDealId[key] = owner
        if (num && !quotationNumberByDealId[key]) quotationNumberByDealId[key] = num
      }
    })

    const dealNumbers = [
      q.dealNumber,
      q.selectedDealNumber,
      q.linkedDealNumber,
      q.data?.dealNumber,
      q.data?.selectedDealNumber,
      q.data?.linkedDealNumber,
    ]
    dealNumbers.forEach((dnum) => {
      const key = String(dnum || '').trim()
      if (key) {
        if (owner && !quotationOwnerByDealNumber[key]) quotationOwnerByDealNumber[key] = owner
        if (num && !quotationNumberByDealNumber[key]) quotationNumberByDealNumber[key] = num
      }
    })

    const custKey = String(q.customerId || q.accountId || q.selectedAccountId || q.data?.selectedAccountId || '').trim()
    if (custKey) {
      if (owner && !quotationOwnerByCustomer[custKey]) quotationOwnerByCustomer[custKey] = owner
      if (num && !quotationNumberByCustomer[custKey]) quotationNumberByCustomer[custKey] = num
    }

    const projKey = normalizeMatchValue(q.projectName || q.title || q.data?.projectName || q.data?.quotationSubject)
    if (projKey) {
      if (owner && !quotationOwnerByProject[projKey]) quotationOwnerByProject[projKey] = owner
      if (num && !quotationNumberByProject[projKey]) quotationNumberByProject[projKey] = num
    }
  })

  // 3. Format Accounts rows matching frontend table columns with quotation enrichment
  const accountsSheetRows = (scopedLeads || []).map((lead, idx) => {
    const rowObj = { 'Sr. No.': idx + 1 }

    // Match best quotation from MongoDB quotations collection
    const matchedQuotations = (quotations || [])
      .map((q) => ({ q, score: getQuotationScoreForAccount(q, lead) }))
      .filter((item) => item.score > 0)
      .sort((left, right) => {
        if (right.score !== left.score) return right.score - left.score
        return new Date(right.q.updatedAt || right.q.createdAt || 0).getTime() - new Date(left.q.updatedAt || left.q.createdAt || 0).getTime()
      })

    const bestQuotation = matchedQuotations[0]?.q
    const resolvedQuotationNumber = bestQuotation
      ? getQuotationNumberFromRecord(bestQuotation)
      : ''
    const resolvedQuotationOwner = bestQuotation
      ? getQuotationOwnerNameFromRecord(bestQuotation, availableUsers)
      : ''

    const isNewlyGeneratedOrNoQuote = !bestQuotation && (
      lead.stage === 'new' ||
      lead.creationMode === 'existing-source-project' ||
      lead.selectedSourceId ||
      lead.linkedSourceId ||
      !lead.quotationNumber
    )

    const enrichedLead = {
      ...lead,
      quotationNumber: isNewlyGeneratedOrNoQuote ? '' : (resolvedQuotationNumber || lead.quotationNumber || lead.quoteNumber || lead.raw?.quotationNumber || ''),
      quotationOwnerName: isNewlyGeneratedOrNoQuote ? '' : (resolvedQuotationOwner || lead.quotationOwnerName || lead.quotationOwner || lead.raw?.quotationOwnerName || ''),
      quotationOwner: isNewlyGeneratedOrNoQuote ? '' : (resolvedQuotationOwner || lead.quotationOwner || lead.quotationOwnerName || lead.raw?.quotationOwner || ''),
    }

    GROUP_ACCOUNTS_COLUMNS.forEach((col) => {
      let val = getColumnTextValue(col, enrichedLead)
      if (col.key === 'quotationOwnerName') {
        val = isNewlyGeneratedOrNoQuote ? '-' : (resolvedQuotationOwner || val || '-')
      } else if (col.key === 'quotationNumber') {
        val = isNewlyGeneratedOrNoQuote ? '-' : (resolvedQuotationNumber || val || '-')
      }
      rowObj[col.label] = (val && String(val).trim()) ? String(val).trim() : '-'
    })
    return rowObj
  })

  // 4. Format Deals rows matching frontend table columns with quotation enrichment
  const dealsSheetRows = (scopedDeals || []).map((deal, idx) => {
    const rowObj = { 'Sr. No.': idx + 1 }

    // Resolve Deal Number format (e.g. DL-00001)
    const rawNumber = deal.dealNumber || deal.number || deal.id || ''
    const dealNumberDisplay = rawNumber && /^DL-\d+$/i.test(String(rawNumber).trim())
      ? String(rawNumber).trim().toUpperCase()
      : (typeof rawNumber === 'number'
          ? `DL-${String(rawNumber).padStart(5, '0')}`
          : String(rawNumber || `DL-${String(idx + 1).padStart(5, '0')}`))

    // Resolve Date
    const rawDate = deal.dealDate
      || deal.accountDate
      || deal.addedDate
      || deal.data?.dealDate
      || deal.data?.accountDate
      || deal.data?.addedDate
      || deal.formData?.dealDate
      || deal.formData?.['Deal Date']
      || deal.formData?.['Added Date']
      || deal.quotationDate
      || deal.createdAt
      || ''
    let dealDateDisplay = '-'
    if (rawDate) {
      const d = new Date(rawDate)
      if (!Number.isNaN(d.getTime())) {
        const dd = String(d.getDate()).padStart(2, '0')
        const mm = String(d.getMonth() + 1).padStart(2, '0')
        const yyyy = d.getFullYear()
        dealDateDisplay = `${dd}-${mm}-${yyyy}`
      }
    }

    // Resolve Project & Customer Name
    const projectNameDisplay = deal.projectName || deal.title || deal.name || deal.data?.projectName || '-'
    const customerNameDisplay = deal.customerName || deal.accountName || deal.companyName || deal.data?.customerName || '-'

    // Resolve Deal Value Currency (numeric for proper Excel currency formatting)
    const dealValRaw = deal.amount ?? deal.value ?? deal.dealValue ?? null
    const dealValNum = (dealValRaw !== null && dealValRaw !== undefined && dealValRaw !== '' && Number.isFinite(Number(dealValRaw)))
      ? Number(dealValRaw)
      : ''

    // Resolve PO Value Currency (numeric for proper Excel currency formatting)
    const poValRaw = deal.poValue ?? deal.data?.poValue ?? null
    const poValNum = (poValRaw !== null && poValRaw !== undefined && poValRaw !== '' && Number.isFinite(Number(poValRaw)))
      ? Number(poValRaw)
      : ''

    // Resolve Quotation Number and Owner from MongoDB quotations lookup
    const dealIdKey = String(deal.id || deal._id || deal.dealId || '').trim()
    const dealNumKey = String(deal.dealNumber || deal.number || '').trim()
    const custKey = String(deal.customerId || deal.accountId || '').trim()
    const projKey = normalizeMatchValue(deal.projectName || deal.title || deal.name)

    const resolvedQuotationOwner =
      (dealIdKey && quotationOwnerByDealId[dealIdKey])
      || (dealNumKey && quotationOwnerByDealNumber[dealNumKey])
      || deal.quotationOwnerName
      || deal.quotationOwner
      || deal.data?.quotationOwnerName
      || deal.data?.quotationOwner
      || (custKey && quotationOwnerByCustomer[custKey])
      || (projKey && quotationOwnerByProject[projKey])
      || '-'

    const resolvedQuotationNo =
      (dealIdKey && quotationNumberByDealId[dealIdKey])
      || (dealNumKey && quotationNumberByDealNumber[dealNumKey])
      || deal.quotationNumber
      || deal.quoteNo
      || deal.data?.quotationNumber
      || (custKey && quotationNumberByCustomer[custKey])
      || (projKey && quotationNumberByProject[projKey])
      || '-'

    rowObj['Deal No.'] = dealNumberDisplay
    rowObj['Project Name'] = projectNameDisplay
    rowObj['Deal Date'] = dealDateDisplay
    rowObj['Deal Owner'] = deal.dealOwnerDisplay || deal.dealOwner || deal.ownerName || '-'
    rowObj['Deal Type'] = deal.dealType || '-'
    rowObj['Deal Status'] = deal.stage || deal.status || 'New'
    rowObj['Deal Value'] = dealValNum
    rowObj['Status Of Customer as per Quotation Given'] = deal.quotationCustomerStatus || deal.data?.quotationCustomerStatus || '-'
    rowObj['Status Of Customer as per Order Received'] = deal.orderCustomerStatus || deal.data?.orderCustomerStatus || '-'
    rowObj['PO Value'] = poValNum
    rowObj['Job No.'] = deal.jobNo || deal.data?.jobNo || '-'
    rowObj['Quotation No.'] = resolvedQuotationNo
    rowObj['Quotation Owner Name'] = resolvedQuotationOwner
    rowObj['Customer Name'] = customerNameDisplay
    rowObj['Lost Order Reason'] = deal.reasonForLostOrder || deal.reasonForLost || deal.data?.reasonForLostOrder || '-'

    return rowObj
  })

  // 5. Build typed CRM Excel columns for both sheets
  const accountsColumns = [
    { key: 'Sr. No.', label: 'Sr. No.', type: 'integer', align: 'center', width: 8 },
    ...GROUP_ACCOUNTS_COLUMNS.map((col) => {
      const isDateCol = /date/i.test(col.key) || /date/i.test(col.label)
      return {
        key: col.label,
        label: col.label,
        type: isDateCol ? 'date' : 'text',
        align: isDateCol ? 'center' : 'left',
      }
    }),
  ]

  const dealsColumns = [
    { key: 'Sr. No.', label: 'Sr. No.', type: 'integer', align: 'center', width: 8 },
    { key: 'Deal No.', label: 'Deal No.', type: 'text', align: 'left', width: 14 },
    { key: 'Project Name', label: 'Project Name', type: 'text', align: 'left', width: 30 },
    { key: 'Deal Date', label: 'Deal Date', type: 'date', align: 'center', width: 14 },
    { key: 'Deal Owner', label: 'Deal Owner', type: 'text', align: 'left', width: 22 },
    { key: 'Deal Type', label: 'Deal Type', type: 'text', align: 'left', width: 16 },
    { key: 'Deal Status', label: 'Deal Status', type: 'text', align: 'left', width: 16 },
    { key: 'Deal Value', label: 'Deal Value', type: 'currency', align: 'right', width: 18 },
    { key: 'Status Of Customer as per Quotation Given', label: 'Status Of Customer as per Quotation Given', type: 'text', align: 'left', width: 26 },
    { key: 'Status Of Customer as per Order Received', label: 'Status Of Customer as per Order Received', type: 'text', align: 'left', width: 26 },
    { key: 'PO Value', label: 'PO Value', type: 'currency', align: 'right', width: 18 },
    { key: 'Job No.', label: 'Job No.', type: 'text', align: 'left', width: 14 },
    { key: 'Quotation No.', label: 'Quotation No.', type: 'text', align: 'left', width: 18 },
    { key: 'Quotation Owner Name', label: 'Quotation Owner Name', type: 'text', align: 'left', width: 22 },
    { key: 'Customer Name', label: 'Customer Name', type: 'text', align: 'left', width: 28 },
    { key: 'Lost Order Reason', label: 'Lost Order Reason', type: 'text', align: 'left', width: 24 },
  ]

  // 6. Build certified SheetJS worksheets with CRM banner, headers, number formats & auto-fit widths
  const buildFormattedSheet = ({ title, subtitle, columns, rows }) => {
    const colCount = Math.max(columns.length, 1)
    const aoa = [
      ['SWATI SWITCHGEARS INDIA PVT. LTD.'],
      [title],
      [subtitle],
      [],
      columns.map((c) => c.label),
    ]

    ;(rows || []).forEach((row) => {
      aoa.push(columns.map((col) => {
        const val = row?.[col.key]
        if (val === null || val === undefined || val === '') return '-'
        if (typeof val === 'number') {
          return Number.isFinite(val) ? val : '-'
        }
        const str = String(val)
        return str.length > 32767 ? str.slice(0, 32767) : str
      }))
    })

    const ws = XLSX.utils.aoa_to_sheet(aoa)

    // Merge banner rows across all columns
    if (colCount > 1) {
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: colCount - 1 } },
      ]
    }

    // Apply Excel number formats to numeric currency & integer cells
    const dataStartRow = 5
    for (let rIdx = 0; rIdx < (rows || []).length; rIdx += 1) {
      const sheetRow = dataStartRow + rIdx
      columns.forEach((col, cIdx) => {
        if (col.type === 'currency' || col.type === 'integer') {
          const cellRef = XLSX.utils.encode_cell({ r: sheetRow, c: cIdx })
          const cell = ws[cellRef]
          if (cell && cell.t === 'n') {
            cell.z = col.type === 'currency' ? '#,##0.00' : '0'
          }
        }
      })
    }

    // Auto-fit column widths
    ws['!cols'] = columns.map((col) => {
      let maxLen = String(col.label || '').length
      ;(rows || []).forEach((row) => {
        const val = row?.[col.key]
        if (val !== null && val !== undefined) {
          const len = String(val).length
          if (len > maxLen) maxLen = len
        }
      })
      const baseWidth = col.width ? Math.max(col.width, maxLen + 4) : maxLen + 4
      return { wch: Math.min(Math.max(baseWidth, 12), 60) }
    })

    return ws
  }

  const accountsSheet = buildFormattedSheet({
    title: 'Accounts Leads Export',
    subtitle: `${scopeLabel} | Accounts / Leads Export (${accountsSheetRows.length} records)`,
    columns: accountsColumns,
    rows: accountsSheetRows,
  })

  const dealsSheet = buildFormattedSheet({
    title: 'Deals Export',
    subtitle: `${scopeLabel} | Deals Export (${dealsSheetRows.length} records)`,
    columns: dealsColumns,
    rows: dealsSheetRows,
  })

  const workbook = XLSX.utils.book_new()
  const dateStamp = new Date().toISOString().slice(0, 10)

  if (primary === 'deals') {
    XLSX.utils.book_append_sheet(workbook, dealsSheet, 'Deals')
    XLSX.utils.book_append_sheet(workbook, accountsSheet, 'Accounts')
    XLSX.writeFile(workbook, `Deals_Leads_Export_${dateStamp}.xlsx`)
  } else {
    XLSX.utils.book_append_sheet(workbook, accountsSheet, 'Accounts')
    XLSX.utils.book_append_sheet(workbook, dealsSheet, 'Deals')
    XLSX.writeFile(workbook, `Accounts_Leads_Deals_Export_${dateStamp}.xlsx`)
  }

  return {
    accountsCount: accountsSheetRows.length,
    dealsCount: dealsSheetRows.length,
    quotationsCount: (quotations || []).length,
  }
}

export default exportAllAccountsAndDealsWorkbook
