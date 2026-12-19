const fs = require('fs')
const path = require('path')
const storageService = require('./storageService')
const quotationRepository = require('../repositories/quotationRepository')
const { createCrudService } = require('./crudServiceFactory')
const { AppError } = require('../utils/appError')
const { getNextCounterSequence } = require('../models/mongoModels')
const quotationNumberService = require('./quotationNumberService')

const DEFAULT_QUOTATION_NUMBER_START = 1001

const computeTotals = (lineItems = []) => {
  let total = 0
  let tax = 0
  let discount = 0
  lineItems.forEach((item) => {
    const qty = Number(item?.quantity ?? 1) || 0
    const rate = Number(item?.rate ?? item?.price ?? 0) || 0
    const lineTotal = qty * rate
    total += lineTotal
    tax += Number(item?.tax ?? 0) || 0
    discount += Number(item?.discount ?? 0) || 0
  })
  return { total, tax, discount }
}

const parseQuotationNumber = (quotationNumber = '') => {
  const match = String(quotationNumber).match(/(\d+)$/)
  return match ? Number.parseInt(match[1], 10) : NaN
}

const buildQuotationNumber = (sequence, referenceDate) => {
  const year = new Date(referenceDate || Date.now()).getFullYear()
  return `SSIPL/${year}/${String(sequence).padStart(4, '0')}`
}

const getQuotationSequenceMonth = (referenceDate) => {
  const date = new Date(referenceDate || Date.now())
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date
  const year = validDate.getFullYear()
  const month = String(validDate.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

const isUploadQuotationPayload = (body = {}) => Boolean(
  body.quoteFile
  || body.quoteFileName
  || body.quotationFileName
  || body.uploadedQuotationFileName
)

const isInSequenceWindow = (sequence) => (
  Number.isFinite(sequence)
  && sequence >= DEFAULT_QUOTATION_NUMBER_START
  && sequence < 10000
)

const hasExplicitValue = (value) => value !== undefined && value !== null && value !== ''

const toExplicitNumber = (value) => (
  hasExplicitValue(value) && Number.isFinite(Number(value)) ? Number(value) : undefined
)

const getExplicitRevisionAmount = (source = {}, code) => {
  const data = source.data || {}
  const revisionAmounts = source.quotationRevisionAmounts || data.quotationRevisionAmounts || {}
  const key = `${String(code).toLowerCase()}Amount`

  // revisionAmountR* is historically written as 0 for every unused slot.
  // A revision is real only when the revision map/history or its raw r*Amount
  // field explicitly contains it.
  if (Object.prototype.hasOwnProperty.call(revisionAmounts, code) && hasExplicitValue(revisionAmounts[code])) {
    return revisionAmounts[code]
  }
  if (Object.prototype.hasOwnProperty.call(data.quotationRevisionAmounts || {}, code) && hasExplicitValue(data.quotationRevisionAmounts[code])) {
    return data.quotationRevisionAmounts[code]
  }
  const hasRawRevisionField = Object.prototype.hasOwnProperty.call(source, key) || Object.prototype.hasOwnProperty.call(data, key)
  if (Object.prototype.hasOwnProperty.call(source, key) && hasExplicitValue(source[key])) return source[key]
  if (Object.prototype.hasOwnProperty.call(data, key) && hasExplicitValue(data[key])) return data[key]

  const revisionsList = Array.isArray(source.revisions)
    ? source.revisions
    : (Array.isArray(data.revisions) ? data.revisions : [])
  const foundRev = revisionsList.find((r) => {
    const revCode = r?.revisionCode || (r?.revisionNo === 0 ? 'R0' : r?.revisionNo ? `R${r.revisionNo}` : '')
    return String(revCode).toUpperCase() === String(code).toUpperCase()
  })
  if (foundRev && hasExplicitValue(foundRev.amount)) return foundRev.amount

  if (String(code).toUpperCase() === 'R0') {
    const baseAmt = source.amount ?? data.amount
    if (hasExplicitValue(baseAmt)) return baseAmt
  }

  // Legacy revisionAmountR* fields are only valid when no raw r*Amount field
  // exists. Old documents use zero/nonzero placeholders in these fields.
  if (!hasRawRevisionField && hasExplicitValue(source[`revisionAmount${code}`]) && Number(source[`revisionAmount${code}`]) !== 0) return source[`revisionAmount${code}`]
  if (!hasRawRevisionField && hasExplicitValue(data[`revisionAmount${code}`]) && Number(data[`revisionAmount${code}`]) !== 0) return data[`revisionAmount${code}`]
  return ''
}

const parseRevisionNumber = (code) => {
  const parsed = Number.parseInt(String(code || '').replace(/\D/g, ''), 10)
  return Number.isNaN(parsed) ? null : parsed
}

const getSavedRevisionNumbers = (record = {}) => {
  const revisions = Array.isArray(record.revisions)
    ? record.revisions
    : (Array.isArray(record.data?.revisions) ? record.data.revisions : [])
  const revisionNumbers = new Set()

  ;['R0', 'R1', 'R2', 'R3'].forEach((code) => {
    if (hasExplicitValue(getExplicitRevisionAmount(record, code))) {
      const revNo = parseRevisionNumber(code)
      if (revNo !== null) revisionNumbers.add(revNo)
    }
  })

  revisions.forEach((revision) => {
    const code = revision.revisionCode || (revision.revisionNo === 0 ? 'R0' : revision.revisionNo ? `R${revision.revisionNo}` : '')
    const revNo = parseRevisionNumber(code)
    if (revNo !== null && hasExplicitValue(revision.amount)) {
      revisionNumbers.add(revNo)
    }
  })

  return Array.from(revisionNumbers).sort((a, b) => a - b)
}

const buildSafeMongoIdQuery = (targetId, extraStringFields = []) => {
  const strVal = String(targetId || '').trim()
  if (!strVal) return null

  const mongoose = require('mongoose')
  const numVal = Number(strVal)
  const isNum = !Number.isNaN(numVal)
  const conditions = [
    { id: strVal },
    { legacyId: strVal },
    ...extraStringFields.map((field) => ({ [field]: strVal })),
  ]

  if (isNum) {
    conditions.push({ id: numVal })
    conditions.push({ legacyId: numVal })
    extraStringFields.forEach((field) => conditions.push({ [field]: numVal }))
  }

  if (mongoose.Types.ObjectId.isValid(strVal)) {
    conditions.push({ _id: strVal })
  }

  return { $or: conditions }
}

const getRecordSequenceMonth = (record = {}) => (
  record.quotationSequenceMonth
  || record.data?.quotationSequenceMonth
  || getQuotationSequenceMonth(record.quotationDate || record.data?.quotationDate || record.createdAt)
)

const getNextQuotationSequenceForMonth = (records = [], sequenceMonth) => {
  const maxSequence = records.reduce((currentMax, record) => {
    if (getRecordSequenceMonth(record) !== sequenceMonth) return currentMax

    const parsedValue = parseQuotationNumber(
      record?.quoteNumber
      || record?.quotationNumber
      || record?.data?.quoteNumber
      || record?.data?.quotationNumber
    )

    return isInSequenceWindow(parsedValue)
      ? Math.max(currentMax, parsedValue)
      : currentMax
  }, DEFAULT_QUOTATION_NUMBER_START - 1)

  return maxSequence + 1
}

const parseJsonValue = (value) => {
  try {
    return JSON.parse(value)
  } catch (_error) {
    return null
  }
}

const toLineItemSource = (lineItems) => {
  if (Array.isArray(lineItems)) return lineItems
  if (lineItems && typeof lineItems === 'object') return [lineItems]
  if (typeof lineItems !== 'string') return []

  const parsedValue = parseJsonValue(lineItems.trim())
  if (Array.isArray(parsedValue)) return parsedValue
  if (parsedValue && typeof parsedValue === 'object') return [parsedValue]
  return []
}

const normalizeLineItem = (lineItem, index) => {
  if (typeof lineItem === 'string') {
    const parsedValue = parseJsonValue(lineItem.trim())
    return normalizeLineItem(parsedValue, index)
  }

  if (!lineItem || typeof lineItem !== 'object' || Array.isArray(lineItem)) {
    return null
  }

  const description = String(lineItem.description ?? lineItem.product ?? '').trim()
  if (!description) {
    return null
  }

  const quantity = String(lineItem.quantity ?? '1').trim() || '1'
  const rate = String(lineItem.rate ?? lineItem.price ?? '0').trim() || '0'
  const amount = Number(lineItem.amount)
  const computedAmount = (Number(quantity) || 0) * (Number(rate) || 0)

  return {
    ...lineItem,
    id: lineItem.id || `line-item-${index + 1}`,
    description,
    quantity,
    unit: String(lineItem.unit ?? 'Nos').trim() || 'Nos',
    rate,
    amount: Number.isFinite(amount) ? amount : computedAmount,
  }
}

const normalizeLineItems = (lineItems = []) => (
  toLineItemSource(lineItems)
    .map((lineItem, index) => normalizeLineItem(lineItem, index))
    .filter(Boolean)
)

const getNextQuotationSequence = (records = [], referenceDate) => {
  const sequenceMonth = getQuotationSequenceMonth(referenceDate)
  const maxSequence = records.reduce((currentMax, record) => {
    if (getRecordSequenceMonth(record) !== sequenceMonth) return currentMax

    const parsedValue = parseQuotationNumber(
      record?.quoteNumber
      || record?.quotationNumber
      || record?.data?.quoteNumber
      || record?.data?.quotationNumber
    )

    return isInSequenceWindow(parsedValue)
      ? Math.max(currentMax, parsedValue)
      : currentMax
  }, DEFAULT_QUOTATION_NUMBER_START - 1)

  return maxSequence + 1
}

const resolveActiveRevisionCode = (body = {}, existing = null) => {
  if (body?.revisionCode && body.revisionCode !== 'Normal') {
    return body.revisionCode
  }

  if (typeof body?.revisionNo === 'number' && body.revisionNo >= 0) {
    return body.revisionNo === 0 ? 'R0' : `R${body.revisionNo}`
  }

  if (Array.isArray(body?.revisions) && body.revisions.length > 0) {
    const lastRev = body.revisions[body.revisions.length - 1]
    if (lastRev?.revisionCode) return lastRev.revisionCode
  }

  if (body?.quotationRevisionAmounts && typeof body.quotationRevisionAmounts === 'object') {
    const revKeys = Object.keys(body.quotationRevisionAmounts).filter((k) => /^R\d+$/i.test(k))
    if (revKeys.length > 0) {
      revKeys.sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
      return revKeys[revKeys.length - 1]
    }
  }

  if (existing?.revisionCode && existing.revisionCode !== 'Normal') {
    return existing.revisionCode
  }

  if (typeof existing?.revisionNo === 'number' && existing.revisionNo >= 0) {
    return existing.revisionNo === 0 ? 'R0' : `R${existing.revisionNo}`
  }

  if (Array.isArray(existing?.revisions) && existing.revisions.length > 0) {
    const lastRev = existing.revisions[existing.revisions.length - 1]
    if (lastRev?.revisionCode) return lastRev.revisionCode
  }

  if (Array.isArray(existing?.data?.revisions) && existing.data.revisions.length > 0) {
    const lastRev = existing.data.revisions[existing.data.revisions.length - 1]
    if (lastRev?.revisionCode) return lastRev.revisionCode
  }

  return 'R1'
}

const formatQuotationNumberWithRevision = (baseNumber, revisionCode) => {
  if (!baseNumber) return ''
  const cleanBase = String(baseNumber).replace(/-R\d+$/i, '').trim()
  if (!revisionCode || revisionCode === 'Normal') return cleanBase
  return `${cleanBase}-${revisionCode}`
}

const resolveQuoteNumber = async (body, existing, actor) => {
  const requestedQuoteNumber = String(body.quoteNumber || body.quotationNumber || '').trim()
  const referenceDate = body.quotationDate || body.createdAt || existing?.quotationDate || existing?.createdAt
  const quotationSequenceMonth = getQuotationSequenceMonth(referenceDate)
  const activeRevCode = resolveActiveRevisionCode(body, existing)

  if (existing) {
    let retainedQuoteNumber = requestedQuoteNumber || existing.quoteNumber || existing.data?.quotationNumber || existing.data?.quoteNumber
    if (!retainedQuoteNumber || !quotationNumberService.isNewQuotationNumberFormat(retainedQuoteNumber)) {
      retainedQuoteNumber = await quotationNumberService.resolveOrAllocateQuotationNumber(existing, actor)
    }
    const formattedNumber = formatQuotationNumberWithRevision(retainedQuoteNumber, activeRevCode)
    return {
      quoteNumber: formattedNumber,
      quotationSequenceMonth: existing.quotationSequenceMonth || existing.data?.quotationSequenceMonth || quotationSequenceMonth,
      quotationSequence: existing.quotationSequence || existing.data?.quotationSequence || parseQuotationNumber(formattedNumber),
    }
  }

  const existingRecords = quotationRepository.listForActor
    ? await quotationRepository.listForActor(actor, { companyWide: true })
    : await quotationRepository.listAll()
  const existingNumbers = new Set(
    existingRecords
      .map((record) => String(record.quoteNumber || record.data?.quotationNumber || '').trim())
      .filter(Boolean)
  )

  if (requestedQuoteNumber && isUploadQuotationPayload(body) && !existingNumbers.has(requestedQuoteNumber)) {
    const formattedNumber = formatQuotationNumberWithRevision(requestedQuoteNumber, activeRevCode)
    return {
      quoteNumber: formattedNumber,
      quotationSequenceMonth,
      quotationSequence: parseQuotationNumber(formattedNumber),
    }
  }

  const generated = await quotationNumberService.generateQuotationNumber(actor, referenceDate)
  const formattedNumber = formatQuotationNumberWithRevision(generated.quoteNumber, activeRevCode)
  return {
    quoteNumber: formattedNumber,
    quotationSequence: generated.sequence,
    quotationSequenceMonth: String(generated.financialYear),
    financialYear: generated.financialYear,
    ownerCode: generated.ownerCode,
  }
}

// ── Duplicate detection ────────────────────────────────────────────────
const normalizeText = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')

const roundCurrency = (value) => Math.round((Number(value) || 0) * 100) / 100

const buildLineItemSignature = (items = []) => (
  items
    .map((item) => [
      normalizeText(item.description),
      String(item.quantity ?? '').trim(),
      String(item.rate ?? item.price ?? '').trim(),
    ].join('|'))
    .sort()
    .join('||')
)

const pickQuotationField = (record, ...keys) => {
  for (const key of keys) {
    const value = record?.[key] ?? record?.data?.[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value
    }
  }
  return ''
}

const buildQuotationFingerprint = (record, candidateLineItems) => {
  const lineItems = candidateLineItems
    || (Array.isArray(record?.lineItems) ? record.lineItems : null)
    || (Array.isArray(record?.data?.lineItems) ? record.data.lineItems : [])

  return {
    customer:    normalizeText(pickQuotationField(record, 'customerName', 'companyName', 'clientName')),
    project:     normalizeText(pickQuotationField(record, 'projectName')),
    architect:   normalizeText(pickQuotationField(record, 'architectName')),
    pmc:         normalizeText(pickQuotationField(record, 'pmcName')),
    title:       normalizeText(pickQuotationField(record, 'title', 'quotationSubject')),
    total:       roundCurrency(pickQuotationField(record, 'totalAmount', 'amount')),
    tax:         roundCurrency(pickQuotationField(record, 'taxAmount', 'gstAmount')),
    discount:    roundCurrency(pickQuotationField(record, 'discountAmount', 'discount')),
    lineItems:   buildLineItemSignature(lineItems),
  }
}

const fingerprintsMatch = (a, b) => (
  a.customer === b.customer
  && a.project === b.project
  && a.architect === b.architect
  && a.pmc === b.pmc
  && a.title === b.title
  && a.total === b.total
  && a.tax === b.tax
  && a.discount === b.discount
  && a.lineItems === b.lineItems
  // Require at least one meaningful field to avoid blocking empty payloads
  && (a.customer || a.project || a.title)
  && a.lineItems
)

const findDuplicateQuotation = async (actor, candidate) => {
  const existingRecords = quotationRepository.listForActor
    ? await quotationRepository.listForActor(actor, { companyWide: true })
    : await quotationRepository.listAll()
  return existingRecords.find((record) => (
    fingerprintsMatch(buildQuotationFingerprint(record), candidate)
    && String(record.status || '').toLowerCase() !== 'cancelled'
  )) || null
}

const buildPayload = async (body, actor, existing) => {
  const requestedLineItems = Object.prototype.hasOwnProperty.call(body || {}, 'lineItems')
    ? body.lineItems
    : existing?.lineItems
  const lineItems = normalizeLineItems(requestedLineItems || [])
  const computed = computeTotals(lineItems)

  const existingQuotations = quotationRepository.listAll
    ? await quotationRepository.listAll()
    : []

  const candidateCustomerId = String(body.customerId ?? body.selectedAccountId ?? existing?.customerId ?? '').trim()
  const candidateDealId = String(body.dealId ?? existing?.dealId ?? '').trim()
  const candidateQuoteNumber = String(body.quoteNumber ?? body.quotationNumber ?? existing?.quoteNumber ?? '').trim()

  const matchingQuotations = existingQuotations.filter((rec) => {
    if (existing && String(rec.id) === String(existing.id)) return false
    const recCustId = String(rec.customerId || rec.data?.selectedAccountId || '').trim()
    const recDealId = String(rec.dealId || rec.data?.dealId || '').trim()
    const recQuoteNo = String(rec.quoteNumber || rec.quotationNumber || rec.data?.quotationNumber || '').trim()

    if (candidateQuoteNumber && recQuoteNo === candidateQuoteNumber) return true
    if (candidateDealId && recDealId === candidateDealId) return true
    if (candidateCustomerId && recCustId === candidateCustomerId) return true
    return false
  }).sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))

  const isExplicitRevision = Boolean(body.isRevision || body.parentQuotationId || body.revisionCode)
  const hasRevisionAmountChange = Boolean(
    body.quotationRevisionAmounts ||
    body.revisionAmountR1 || body.revisionAmountR2 || body.revisionAmountR3 ||
    body.r1Amount || body.r2Amount || body.r3Amount ||
    body.revisions
  )
  const isRevision = isExplicitRevision || hasRevisionAmountChange || (matchingQuotations.length > 0 && !existing)

  let revisionCode = resolveActiveRevisionCode(body, existing)
  let revisionNo = body.revisionNo ?? (existing?.revisionNo ?? (parseInt(revisionCode.replace(/\D/g, ''), 10) || 0))
  if (revisionCode === 'Normal') revisionCode = 'R1'
  let parentQuotationId = body.parentQuotationId || existing?.parentQuotationId || null

  if (!existing && isRevision && matchingQuotations.length > 0) {
    if (!parentQuotationId) {
      parentQuotationId = matchingQuotations[0].id || matchingQuotations[0]._id
    }
  }

  // Duplicate detection runs before quote-number allocation only if NOT a revision and NOT an upload payload
  if (!existing && !isRevision && !isUploadQuotationPayload(body)) {
    const candidateFingerprint = buildQuotationFingerprint({
      customerName: body.customerName ?? body.companyName ?? body.clientName,
      projectName: body.projectName,
      architectName: body.architectName,
      pmcName: body.pmcName,
      title: body.title ?? body.quotationSubject,
      totalAmount: body.totalAmount ?? body.amount ?? computed.total,
      taxAmount: body.taxAmount ?? body.gstAmount ?? computed.tax,
      discountAmount: body.discountAmount ?? body.discount ?? computed.discount,
    }, lineItems)

    // Do not throw duplicate error when creating or updating quotation revisions for an Account or Deal
    /*
    const duplicate = await findDuplicateQuotation(actor, candidateFingerprint)
    if (duplicate) {
      const existingQuoteNumber = pickQuotationField(duplicate, 'quoteNumber', 'quotationNumber') || 'unknown'
      const customerLabel = pickQuotationField(duplicate, 'customerName', 'companyName', 'clientName') || '-'
      const projectLabel = pickQuotationField(duplicate, 'projectName') || pickQuotationField(duplicate, 'title') || '-'
      const message = `Duplicate quotation found: Quotation No. ${existingQuoteNumber} already exists for ${customerLabel} / ${projectLabel}. Please change the title, project, or quotation details before generating again.`

      const duplicateError = new AppError(message, 409, {
        code: 'DUPLICATE_QUOTATION',
        existingQuoteNumber,
        existingQuotationId: duplicate.id,
        customerName: customerLabel,
        projectName: projectLabel,
      })
      duplicateError.code = 'DUPLICATE_QUOTATION'
      throw duplicateError
    }
    */
  }

  const {
    quoteNumber,
    quotationSequence,
    quotationSequenceMonth,
  } = await resolveQuoteNumber(body, existing, actor)
  const customerName = body.customerName
    ?? body.companyName
    ?? body.clientName
    ?? existing?.customerName
    ?? existing?.data?.companyName
    ?? null
  let customerId = body.customerId
    ?? body.selectedAccountId
    ?? existing?.customerId
    ?? existing?.data?.selectedAccountId
    ?? null

  if (!customerId && (body.dealId || existing?.dealId)) {
    const { getMongoModel } = require('../models/mongoModels')
    const DealModel = getMongoModel('deals')
    const targetDealId = body.dealId || existing?.dealId
    const dealQuery = buildSafeMongoIdQuery(targetDealId, ['dealNumber'])
    if (dealQuery) {
      const dealDoc = await DealModel.findOne(dealQuery).lean()
      if (dealDoc) {
        customerId = dealDoc.accountId || dealDoc.customerId || dealDoc.data?.accountId || dealDoc.data?.customerId || null
      }
    }
  }
  const totalAmount = body.totalAmount ?? body.amount ?? existing?.totalAmount ?? computed.total
  const taxAmount = body.taxAmount ?? body.gstAmount ?? existing?.taxAmount ?? computed.tax
  const discountAmount = body.discountAmount ?? body.discount ?? existing?.discountAmount ?? computed.discount
  const notes = body.notes ?? body.quotationNotes ?? existing?.notes ?? existing?.data?.quotationNotes ?? ''

  const revisionReason = body.revisionReason || existing?.revisionReason || ''

  const revisions = body.revisions ?? existing?.revisions ?? existing?.data?.revisions ?? null
  const quotationRevisionAmounts = body.quotationRevisionAmounts ?? existing?.quotationRevisionAmounts ?? existing?.data?.quotationRevisionAmounts ?? null
  const r0Amount = body.r0Amount ?? existing?.r0Amount ?? existing?.data?.r0Amount
  const r1Amount = body.r1Amount ?? existing?.r1Amount ?? existing?.data?.r1Amount
  const r2Amount = body.r2Amount ?? existing?.r2Amount ?? existing?.data?.r2Amount
  const r3Amount = body.r3Amount ?? existing?.r3Amount ?? existing?.data?.r3Amount

  return {
    quoteNumber,
    quotationNumber: quoteNumber,
    quotationSequence,
    quotationSequenceMonth,
    title: body.title ?? body.quotationSubject ?? body.projectName ?? existing?.title ?? 'Quotation',
    customerName,
    customerId,
    dealId: body.dealId ?? existing?.dealId ?? null,
    status: body.status ?? existing?.status ?? 'draft',
    totalAmount,
    taxAmount,
    discountAmount,
    currency: body.currency ?? existing?.currency ?? 'INR',
    validUntil: body.validUntil ?? existing?.validUntil ?? null,
    lineItems,
    notes,
    revisionNo,
    revisionCode,
    parentQuotationId,
    revisionReason,
    ttaOrg: body.ttaOrg ?? existing?.ttaOrg ?? '',
    assignedTo: body.assignedTo ?? existing?.assignedTo ?? (actor.role === 'user' ? actor.id : null),
    createdBy: existing?.createdBy ?? actor.id,
    selectedAccountOwner: body.selectedAccountOwner ?? body.accountOwner ?? existing?.selectedAccountOwner ?? existing?.accountOwner ?? existing?.data?.selectedAccountOwner ?? existing?.data?.accountOwner ?? '',
    accountOwner: body.selectedAccountOwner ?? body.accountOwner ?? existing?.selectedAccountOwner ?? existing?.accountOwner ?? existing?.data?.selectedAccountOwner ?? existing?.data?.accountOwner ?? '',
    ...(revisions ? { revisions } : {}),
    ...(quotationRevisionAmounts ? { quotationRevisionAmounts } : {}),
    ...(r0Amount !== undefined ? { r0Amount } : {}),
    ...(r1Amount !== undefined ? { r1Amount } : {}),
    ...(r2Amount !== undefined ? { r2Amount } : {}),
    ...(r3Amount !== undefined ? { r3Amount } : {}),
    data: {
      ...(existing?.data || {}),
      ...body,
      quoteNumber,
      quotationNumber: quoteNumber,
      quotationSequence,
      quotationSequenceMonth,
      customerName,
      customerId,
      amount: totalAmount,
      totalAmount,
      taxAmount,
      discountAmount,
      lineItems,
      notes,
      revisionNo,
      revisionCode,
      parentQuotationId,
      revisionReason,
      ttaOrg: body.ttaOrg ?? existing?.data?.ttaOrg ?? existing?.ttaOrg ?? '',
      quotationNotes: body.quotationNotes ?? existing?.data?.quotationNotes ?? notes,
      createdBy: existing?.createdBy ?? actor.id,
      selectedAccountOwner: body.selectedAccountOwner ?? body.accountOwner ?? existing?.data?.selectedAccountOwner ?? existing?.selectedAccountOwner ?? '',
      accountOwner: body.selectedAccountOwner ?? body.accountOwner ?? existing?.data?.accountOwner ?? existing?.accountOwner ?? '',
      userId: body.userId ?? existing?.data?.userId ?? existing?.createdBy ?? actor.id,
      ...(revisions ? { revisions } : {}),
      ...(quotationRevisionAmounts ? { quotationRevisionAmounts } : {}),
      ...(r0Amount !== undefined ? { r0Amount } : {}),
      ...(r1Amount !== undefined ? { r1Amount } : {}),
      ...(r2Amount !== undefined ? { r2Amount } : {}),
      ...(r3Amount !== undefined ? { r3Amount } : {}),
    },
  }
}

const syncQuotationToLeadsAndDeals = async (quotationRecord) => {
  try {
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    const quotationRepo = require('../repositories/quotationRepository')

    let customerId = quotationRecord.customerId || quotationRecord.data?.selectedAccountId || quotationRecord.data?.customerId
    const dealId = quotationRecord.dealId || quotationRecord.data?.dealId

    if (!customerId && dealId) {
      const dealQuery = buildSafeMongoIdQuery(dealId, ['dealNumber'])
      if (dealQuery) {
        const dealDoc = await Deal.findOne(dealQuery).lean()
        if (dealDoc) {
          customerId = dealDoc.accountId || dealDoc.customerId || dealDoc.data?.accountId || dealDoc.data?.customerId || null
        }
      }
    }

    const allQuotes = await quotationRepo.listAll()
    const siblingQuotes = allQuotes.filter((q) => {
      const qCust = String(q.customerId || q.data?.selectedAccountId || '').trim()
      const qDeal = String(q.dealId || q.data?.dealId || '').trim()
      const qNo = String(q.quoteNumber || q.quotationNumber || '').trim()
      const thisNo = String(quotationRecord.quoteNumber || quotationRecord.quotationNumber || '').trim()

      if (thisNo && qNo === thisNo) return true
      if (dealId && qDeal === String(dealId).trim()) return true
      if (customerId && qCust === String(customerId).trim()) return true
      return false
    }).sort((a, b) => (a.revisionNo ?? 0) - (b.revisionNo ?? 0))

    const revisionAmounts = {}
    const revisionHistory = []

    siblingQuotes.forEach((sq) => {
      const code = sq.revisionCode || (sq.revisionNo === 0 ? 'R0' : sq.revisionNo ? `R${sq.revisionNo}` : 'R0')
      const explicitAmount = getExplicitRevisionAmount(sq, code)
      const amt = hasExplicitValue(explicitAmount) ? Number(explicitAmount) : 0
      revisionAmounts[code] = amt
      revisionHistory.push({
        revisionCode: code,
        revisionNo: sq.revisionNo ?? (parseInt(code.replace(/\D/g, ''), 10) || 0),
        amount: amt,
        date: sq.quotationDate || sq.createdAt || new Date().toISOString().slice(0, 10),
        status: sq.status || 'draft',
      })
    })

    const isApproved = String(quotationRecord.status || '').toLowerCase() === 'approved'

    if (isApproved && siblingQuotes.length > 1) {
      const norm = (v) => String(v || '').trim().toLowerCase()
      const targetProject = norm(quotationRecord.projectName || quotationRecord.data?.projectName)
      const targetAccount = norm(
        quotationRecord.accountName ||
        quotationRecord.companyName ||
        quotationRecord.customerName ||
        quotationRecord.data?.accountName ||
        quotationRecord.data?.companyName
      )
      const targetParentId = String(quotationRecord.parentQuotationId || quotationRecord.id || '')
      const targetBaseNo = norm(
        (quotationRecord.quotationNumber || quotationRecord.quoteNumber || '').replace(/-R\d+$/i, '')
      )

      for (const sq of siblingQuotes) {
        if (String(sq.id) === String(quotationRecord.id)) continue
        const sqProject = norm(sq.projectName || sq.data?.projectName)
        const sqAccount = norm(
          sq.accountName || sq.companyName || sq.customerName || sq.data?.accountName || sq.data?.companyName
        )
        const sqParentId = String(sq.parentQuotationId || sq.id || '')
        const sqBaseNo = norm((sq.quotationNumber || sq.quoteNumber || '').replace(/-R\d+$/i, ''))

        const sameProject = !targetProject || sqProject === targetProject
        const sameAccount = !targetAccount || sqAccount === targetAccount
        const sameRecordFamily =
          (targetParentId && sqParentId === targetParentId) ||
          (targetBaseNo && sqBaseNo === targetBaseNo)

        if (sameProject && sameAccount && sameRecordFamily) {
          try {
            await quotationRepo.update(sq.id, { status: 'SUPERSEDED', data: { ...sq.data, status: 'SUPERSEDED' } })
          } catch (e) {
            // ignore
          }
        }
      }
    }

    const productName = quotationRecord.productName || quotationRecord.product || quotationRecord.data?.productName || quotationRecord.data?.product || ''
    const productGroup = quotationRecord.productGroup || quotationRecord.data?.productGroup || ''
    const hsn = quotationRecord.hsn || quotationRecord.data?.hsn || ''
    const projectName = quotationRecord.projectName || quotationRecord.data?.projectName || ''
    const architectName = quotationRecord.architectName || quotationRecord.data?.architectName || ''
    const pmcName = quotationRecord.pmcName || quotationRecord.data?.pmcName || ''

    const syncPayload = {
      latestQuotationNumber: quotationRecord.quotationNumber || quotationRecord.quoteNumber,
      latestQuotationAmount: hasExplicitValue(getExplicitRevisionAmount(quotationRecord, quotationRecord.revisionCode || 'R0'))
        ? Number(getExplicitRevisionAmount(quotationRecord, quotationRecord.revisionCode || 'R0'))
        : quotationRecord.amount,
      quotationRevisionCode: quotationRecord.revisionCode || 'R0',
      quotationRevisionNo: quotationRecord.revisionNo ?? 0,
      quotationRevisionAmounts: quotationRecord.quotationRevisionAmounts || revisionAmounts,
      quotationRevisionHistory: quotationRecord.revisions || revisionHistory,
      quotationStatus: quotationRecord.status || 'draft',
      productName,
      productGroup,
      hsn,
      projectName,
      architectName,
      pmcName,
      updatedAt: new Date().toISOString(),
    }

    if (customerId) {
      const customerQuery = buildSafeMongoIdQuery(customerId, ['accountNumber'])
      if (customerQuery) {
      await Lead.updateOne(
        customerQuery,
        {
          $set: {
            'formData.latestQuotationNumber': syncPayload.latestQuotationNumber,
            'formData.quotationNumber': syncPayload.latestQuotationNumber,
            'formData.quoteNumber': syncPayload.latestQuotationNumber,
            'formData.latestQuotationAmount': syncPayload.latestQuotationAmount,
            'formData.quotationRevisionCode': syncPayload.quotationRevisionCode,
            'formData.quotationRevisionNo': syncPayload.quotationRevisionNo,
            'formData.quotationRevisionAmounts': syncPayload.quotationRevisionAmounts,
            'formData.quotationRevisionHistory': syncPayload.quotationRevisionHistory,
            'formData.quotationStatus': syncPayload.quotationStatus,
            ...(productName ? { 'formData.productName': productName, productName, productCategory: productGroup || productName } : {}),
            ...(productGroup ? { 'formData.productGroup': productGroup, productGroup } : {}),
            ...(hsn ? { 'formData.hsn': hsn, hsn } : {}),
            ...(projectName ? { 'formData.projectName': projectName, projectName } : {}),
            ...(architectName ? { 'formData.architectName': architectName, architectName } : {}),
            ...(pmcName ? { 'formData.pmcName': pmcName, pmcName } : {}),
            latestQuotationNumber: syncPayload.latestQuotationNumber,
            quotationNumber: syncPayload.latestQuotationNumber,
            quoteNumber: syncPayload.latestQuotationNumber,
            latestQuotationAmount: syncPayload.latestQuotationAmount,
            quotationRevisionCode: syncPayload.quotationRevisionCode,
            quotationRevisionAmounts: syncPayload.quotationRevisionAmounts,
            quotationRevisionHistory: syncPayload.quotationRevisionHistory,
            quotationStatus: syncPayload.quotationStatus,
          }
        }
      )
      }
    }

    if (dealId) {
      const dealQuery = buildSafeMongoIdQuery(dealId, ['dealNumber'])
      if (dealQuery) {
      await Deal.updateOne(
        dealQuery,
        {
          $set: {
            'data.latestQuotationNumber': syncPayload.latestQuotationNumber,
            'data.quotationNumber': syncPayload.latestQuotationNumber,
            'data.quoteNumber': syncPayload.latestQuotationNumber,
            'data.latestQuotationAmount': syncPayload.latestQuotationAmount,
            'data.quotationRevisionCode': syncPayload.quotationRevisionCode,
            'data.quotationRevisionNo': syncPayload.quotationRevisionNo,
            'data.quotationRevisionAmounts': syncPayload.quotationRevisionAmounts,
            'data.quotationRevisionHistory': syncPayload.quotationRevisionHistory,
            'data.quotationStatus': syncPayload.quotationStatus,
            ...(productName ? { 'data.productName': productName, productName } : {}),
            ...(productGroup ? { 'data.productGroup': productGroup, productGroup } : {}),
            ...(hsn ? { 'data.hsn': hsn, hsn } : {}),
            ...(projectName ? { 'data.projectName': projectName, projectName } : {}),
            ...(architectName ? { 'data.architectName': architectName, architectName } : {}),
            ...(pmcName ? { 'data.pmcName': pmcName, pmcName } : {}),
            latestQuotationNumber: syncPayload.latestQuotationNumber,
            quotationNumber: syncPayload.latestQuotationNumber,
            quoteNumber: syncPayload.latestQuotationNumber,
            latestQuotationAmount: syncPayload.latestQuotationAmount,
            quotationRevisionCode: syncPayload.quotationRevisionCode,
            quotationRevisionAmounts: syncPayload.quotationRevisionAmounts,
            quotationRevisionHistory: syncPayload.quotationRevisionHistory,
            quotationStatus: syncPayload.quotationStatus,
          }
        }
      )
      }
    }
  } catch (syncErr) {
    console.warn('Could not sync quotation revision to leads/deals collections:', syncErr)
  }
}

const quotationService = createCrudService({
  repository: quotationRepository,
  entityLabel: 'Quotation',
  entityType: 'quotation',
  buildPayload,
})

const resolveQuotationRevisionCode = (record = {}) => (
  record.revisionCode || (record.revisionNo === 0 ? 'R0' : record.revisionNo ? `R${record.revisionNo}` : 'R0')
)

const readAttachmentFields = (source = {}) => {
  const data = source?.data && typeof source.data === 'object' ? source.data : {}
  const storagePath = source.uploadedQuotationFilePath || source.quotationFilePath || source.uploadedQuotationStoragePath
    || data.uploadedQuotationFilePath || data.quotationFilePath || data.uploadedQuotationStoragePath
  const fileName = source.uploadedQuotationFileName || source.quotationFileName || source.uploadedLineItemsName
    || data.uploadedQuotationFileName || data.quotationFileName || data.uploadedLineItemsName
  const fileType = source.uploadedQuotationFileType || source.quotationFileType || data.uploadedQuotationFileType || data.quotationFileType || ''
  const fileSize = source.uploadedQuotationFileSize || source.quotationFileSize || data.uploadedQuotationFileSize || data.quotationFileSize || 0

  if (!storagePath && !fileName) return null
  return { storagePath, fileName, fileType, fileSize }
}

const findAttachmentOnDisk = (fileName, storagePath) => {
  if (storagePath) {
    const directPath = storageService.resolveStoredPath(storagePath)
    if (directPath && fs.existsSync(directPath)) {
      return directPath
    }
  }

  if (!fileName) return null

  const cleanName = path.basename(String(fileName).trim())
  const searchDirs = [
    path.join(storageService.getUploadsDir(), 'quotations'),
    storageService.getUploadsDir(),
  ]

  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue

    const targetFile = path.join(dir, cleanName)
    if (fs.existsSync(targetFile)) {
      return targetFile
    }

    try {
      const files = fs.readdirSync(dir)
      const matched = files.find((f) => f.toLowerCase() === cleanName.toLowerCase())
      if (matched) {
        return path.join(dir, matched)
      }
    } catch {
      // ignore directory read errors
    }
  }

  return null
}

const buildAttachmentMetadata = (file = {}) => ({
  uploadedLineItemsName: file.originalname || file.filename || '',
  uploadedQuotationFileName: file.originalname || file.filename || '',
  uploadedQuotationFileSize: file.size || 0,
  uploadedQuotationFileType: file.mimetype || '',
  uploadedQuotationFilePath: file.storagePath || file.filename || '',
})

const mergeRevisionAttachment = (revisions, revisionCode, metadata) => {
  if (!Array.isArray(revisions)) return revisions
  return revisions.map((revision) => {
    const code = resolveQuotationRevisionCode(revision)
    return code === revisionCode ? { ...revision, ...metadata } : revision
  })
}

const isPrivilegedQuotationAdmin = (actor) => {
  if (!actor) return false
  const email = String(actor?.email || '').toLowerCase().trim()
  const name = String(actor?.name || '').toLowerCase().trim()
  const username = String(actor?.username || '').toLowerCase().trim()
  const actorId = String(actor?.id || actor?._id || actor?.legacyId || '').trim()

  // Keval V Shah
  if (
    email === 'keval@swatiswitchgears.com' ||
    name === 'keval v shah' ||
    name === 'keval shah' ||
    username === 'kevalvshah' ||
    actorId === '16'
  ) {
    return true
  }

  // Samir Sheth
  if (
    email === 'samirsheth@swatiswitchgears.com' ||
    email.startsWith('samir.sheth@') ||
    email.startsWith('samirsheth@') ||
    email.startsWith('samir.seth@') ||
    email.startsWith('samirseth@') ||
    name === 'samir sheth' ||
    name === 'samir seth' ||
    username === 'samir-sheth' ||
    username === 'samirsheth' ||
    actorId === '15'
  ) {
    return true
  }

  // Global admin / super_admin role
  if (actor.role === 'admin' || actor.role === 'super_admin') {
    return true
  }

  return false
}

const applyStrictIsolation = (actor) => {
  if (isPrivilegedQuotationAdmin(actor)) return { ...actor, role: 'admin' }
  return { ...actor, role: 'user' }
}

const isSalesExecutiveEditAuthorized = (actor) => {
  if (!actor) return false
  const actorId = String(actor.id || actor._id || actor.legacyId || '').trim()
  if (['15', '16', '17', '18'].includes(actorId)) return true
  const email = String(actor.email || '').trim().toLowerCase()
  if (['keval@swatiswitchgears.com', 'samirsheth@swatiswitchgears.com', 'parth@support.com', 'rushabh@support.com'].includes(email)) return true
  const username = String(actor.username || '').trim().toLowerCase()
  if (['kevalvshah', 'samir-sheth', 'samirsheth', 'parth-crm-support', 'rushabh-crm-support'].includes(username)) return true
  const name = String(actor.name || '').trim().toLowerCase()
  if (['keval v shah', 'keval shah', 'samir sheth', 'samir seth', 'parth crm support', 'rushabh crm support'].includes(name)) return true
  return false
}

module.exports = {
  ...quotationService,
  saveQuotationAttachment: async (actor, id, file, payload = {}) => {
    const existing = await quotationService.get(actor, id)
    if (!file) {
      throw new AppError('No quotation attachment uploaded.', 400)
    }

    const revisionCode = payload.revisionCode || resolveQuotationRevisionCode(existing)
    const metadata = buildAttachmentMetadata(file)
    const existingRevisions = Array.isArray(existing.revisions)
      ? existing.revisions
      : (Array.isArray(existing.data?.revisions) ? existing.data.revisions : null)
    const updatedRevisions = mergeRevisionAttachment(existingRevisions, revisionCode, metadata)

    const updated = await quotationService.update(actor, id, {
      ...metadata,
      ...(updatedRevisions ? { revisions: updatedRevisions } : {}),
    })

    return {
      quotation: updated,
      attachment: {
        revisionCode,
        ...metadata,
      },
    }
  },
  getQuotationAttachmentForView: async (actor, id, revisionCode = '') => {
    const quotation = await quotationService.get(actor, id)
    const requestedRevisionCode = revisionCode || resolveQuotationRevisionCode(quotation)
    const revisions = Array.isArray(quotation.revisions)
      ? quotation.revisions
      : (Array.isArray(quotation.data?.revisions) ? quotation.data.revisions : [])
    const revision = revisions.find((item) => resolveQuotationRevisionCode(item) === requestedRevisionCode) || null
    const candidates = [
      revision,
      quotation,
      quotation.data,
    ].filter(Boolean)

    for (const source of candidates) {
      const attachment = readAttachmentFields(source)
      if (attachment) {
        const fullPath = findAttachmentOnDisk(attachment.fileName, attachment.storagePath)
        if (fullPath) {
          return {
            quotation,
            revisionCode: requestedRevisionCode,
            ...attachment,
            fullPath,
          }
        }
      }
    }

    const hasMetadataOnly = candidates.some((source) => readAttachmentFields(source)?.fileName)
    throw new AppError(
      hasMetadataOnly
        ? 'Quotation attachment metadata exists, but the stored file is not available.'
        : 'Quotation attachment not found.',
      hasMetadataOnly ? 410 : 404
    )
  },
  create: async (actor, payload) => {
    const uploadQuotationAmount = isUploadQuotationPayload(payload)
      ? toExplicitNumber(payload.totalAmount) ?? toExplicitNumber(payload.amount)
      : undefined
    const allQuotes = await quotationRepository.listAll()
    const targetParentId = String(payload.parentQuotationId || payload.data?.parentQuotationId || '').trim()
    const targetCustId = String(payload.customerId || payload.selectedAccountId || payload.data?.selectedAccountId || payload.data?.customerId || '').trim()
    const targetQuoteNo = String(payload.quoteNumber || payload.quotationNumber || payload.data?.quotationNumber || payload.data?.quoteNumber || '').trim()
    const targetDealId = String(payload.dealId || payload.data?.dealId || payload.sourceDealId || payload.data?.sourceDealId || payload.dealNumber || payload.data?.dealNumber || '').trim()
    const targetAccNum = String(payload.clientAccountNumber || payload.data?.clientAccountNumber || '').trim().toLowerCase()
    const targetCompName = String(payload.companyName || payload.customerName || payload.data?.companyName || payload.data?.customerName || '').trim().toLowerCase()
    const targetContext = String(payload.quotationContext || payload.data?.quotationContext || (targetDealId ? 'deal' : 'account')).trim().toLowerCase()

    const existingMatch = allQuotes.find((q) => {
      const qCust = String(q.customerId || q.selectedAccountId || q.data?.selectedAccountId || q.data?.customerId || '').trim()
      const qNo = String(q.quoteNumber || q.quotationNumber || q.data?.quotationNumber || '').trim()
      const qDeal = String(q.dealId || q.data?.dealId || q.sourceDealId || q.data?.sourceDealId || q.dealNumber || q.data?.dealNumber || '').trim()
      const qAccNum = String(q.clientAccountNumber || q.data?.clientAccountNumber || '').trim().toLowerCase()
      const qCompName = String(q.companyName || q.customerName || q.data?.companyName || q.data?.customerName || '').trim().toLowerCase()
      const hasStrongTarget = Boolean(targetDealId || targetCustId || targetAccNum)
      const qContext = String(q.quotationContext || q.data?.quotationContext || (qDeal ? 'deal' : 'account')).trim().toLowerCase()

      if (targetParentId && (String(q.id) === targetParentId || String(q.legacyId) === targetParentId || String(q._id) === targetParentId)) {
        return true
      }

      if (targetContext === 'deal') {
        if (targetDealId && qDeal === targetDealId) return true
        return false
      }

      if (qContext === 'deal') return false

      if (targetCustId) return Boolean(qCust && qCust === targetCustId)
      if (targetAccNum && qAccNum && qAccNum === targetAccNum) return true
      if (!hasStrongTarget && targetQuoteNo && qNo === targetQuoteNo) return true
      if (!hasStrongTarget && targetCompName && qCompName && qCompName === targetCompName) return true
      return false
    })

    if (existingMatch) {
      const existingStatus = String(existingMatch.status || existingMatch.data?.status || '').toLowerCase()
      if (existingStatus === 'approved') {
        throw new AppError('This quotation is already approved and cannot receive another revision.', 409)
      }
      const existingRevAmounts = existingMatch.quotationRevisionAmounts || existingMatch.data?.quotationRevisionAmounts || {}
      const existingRevisions = Array.isArray(existingMatch.revisions)
        ? existingMatch.revisions
        : (Array.isArray(existingMatch.data?.revisions) ? existingMatch.data.revisions : [])

      const savedRevisionNumbers = getSavedRevisionNumbers(existingMatch)
      const currentRevNo = savedRevisionNumbers.length > 0 ? Math.max(...savedRevisionNumbers) : -1
      const nextRevNo = currentRevNo + 1
      const nextRevCode = `R${nextRevNo}`
      const newAmount = toExplicitNumber(payload[`r${nextRevNo}Amount`]) ?? uploadQuotationAmount
      if (newAmount === undefined) {
        throw new AppError(`${nextRevCode} Amount is required to create the next quotation revision.`, 400)
      }

      const resolveRevisionAmount = (code) => {
        const payloadValue = toExplicitNumber(payload[`${code.toLowerCase()}Amount`])
        if (payloadValue !== undefined) return payloadValue
        const existingValue = toExplicitNumber(getExplicitRevisionAmount(existingMatch, code))
        return existingValue
      }

      const r0Amt = resolveRevisionAmount('R0')
      const r1Amt = resolveRevisionAmount('R1')
      const r2Amt = resolveRevisionAmount('R2')
      const r3Amt = resolveRevisionAmount('R3')

      const updatedRevAmounts = {
        ...existingRevAmounts,
        ...(r0Amt !== undefined && r0Amt !== null && r0Amt !== '' ? { R0: Number(r0Amt) } : {}),
        ...(r1Amt !== undefined && r1Amt !== null && r1Amt !== '' ? { R1: Number(r1Amt) } : {}),
        ...(r2Amt !== undefined && r2Amt !== null && r2Amt !== '' ? { R2: Number(r2Amt) } : {}),
        ...(r3Amt !== undefined && r3Amt !== null && r3Amt !== '' ? { R3: Number(r3Amt) } : {}),
        [nextRevCode]: newAmount,
      }

      const originalOwnerName = existingMatch.originalOwner || existingMatch.createdByName || existingMatch.selectedAccountOwner || existingMatch.dealOwner || existingMatch.data?.dealOwner || existingMatch.ownerName || 'Keval V Shah'
      const updatedRevisionsList = [...existingRevisions]
      for (let i = 0; i < nextRevNo; i++) {
        const revCode = `R${i}`
        const revIndex = updatedRevisionsList.findIndex((r) => {
          const code = r.revisionCode || (r.revisionNo === 0 ? 'R0' : r.revisionNo ? `R${r.revisionNo}` : '')
          return code === revCode
        })
        const priorAmt = resolveRevisionAmount(revCode)
        if (revIndex >= 0) {
          if (priorAmt !== undefined && priorAmt !== null && priorAmt !== '') {
            updatedRevisionsList[revIndex].amount = Number(priorAmt)
          }
          if (i === 0 && !updatedRevisionsList[revIndex].owner) {
            updatedRevisionsList[revIndex].owner = originalOwnerName
            updatedRevisionsList[revIndex].createdByName = originalOwnerName
          }
        } else if (priorAmt !== undefined && priorAmt !== null && priorAmt !== '') {
          const originalCreator = originalOwnerName
          updatedRevisionsList.push({
            revisionCode: revCode,
            revisionNo: i,
            amount: Number(priorAmt),
            owner: i === 0 ? originalCreator : (actor?.name || 'User'),
            createdByName: i === 0 ? originalCreator : (actor?.name || 'User'),
            date: existingMatch.quotationDate || existingMatch.data?.quotationDate || existingMatch.createdAt || new Date().toISOString().slice(0, 10),
            status: 'Open',
          })
        }
      }
      const activeCreatorName = actor?.name || existingMatch.dealOwner || 'User'
      const nextRevisionEntry = {
        revisionCode: nextRevCode,
        revisionNo: nextRevNo,
        amount: newAmount,
        owner: activeCreatorName,
        createdBy: actor?.id,
        createdByName: activeCreatorName,
        date: new Date().toISOString().slice(0, 10),
        status: 'Open',
      }
      const existingRevisionIndex = updatedRevisionsList.findIndex((revision) => {
        const code = revision.revisionCode || (revision.revisionNo === 0 ? 'R0' : revision.revisionNo ? `R${revision.revisionNo}` : '')
        return code === nextRevCode
      })
      if (existingRevisionIndex >= 0) {
        updatedRevisionsList[existingRevisionIndex] = {
          ...updatedRevisionsList[existingRevisionIndex],
          ...nextRevisionEntry,
        }
      } else {
        updatedRevisionsList.push(nextRevisionEntry)
      }
      updatedRevisionsList.sort((a, b) => {
        const numA = parseInt(String(a.revisionCode || a.revisionNo || '').replace(/\D/g, ''), 10) || 0
        const numB = parseInt(String(b.revisionCode || b.revisionNo || '').replace(/\D/g, ''), 10) || 0
        return numA - numB
      })

      const baseQuoteNo = existingMatch.quoteNumber || existingMatch.quotationNumber || existingMatch.data?.quotationNumber || existingMatch.data?.quoteNumber || ''
      let retainedQuoteNo = baseQuoteNo
      if (!retainedQuoteNo || !quotationNumberService.isNewQuotationNumberFormat(retainedQuoteNo)) {
        retainedQuoteNo = await quotationNumberService.resolveOrAllocateQuotationNumber(existingMatch, actor)
      }
      const updatedQuoteNumber = formatQuotationNumberWithRevision(retainedQuoteNo, nextRevCode)

      const updatePayload = {
        ...payload,
        originalOwner: originalOwnerName,
        selectedAccountOwner: activeCreatorName,
        accountOwner: activeCreatorName,
        quotationOwner: activeCreatorName,
        quotationOwnerName: activeCreatorName,
        dealOwner: activeCreatorName,
        quoteNumber: updatedQuoteNumber,
        quotationNumber: updatedQuoteNumber,
        revisionCode: nextRevCode,
        revisionNo: nextRevNo,
        r0Amount: r0Amt !== undefined ? String(r0Amt) : existingMatch.data?.r0Amount,
        r1Amount: r1Amt !== undefined ? String(r1Amt) : existingMatch.data?.r1Amount,
        r2Amount: r2Amt !== undefined ? String(r2Amt) : existingMatch.data?.r2Amount,
        r3Amount: r3Amt !== undefined ? String(r3Amt) : existingMatch.data?.r3Amount,
        revisionAmountR0: r0Amt !== undefined ? Number(r0Amt) : existingMatch.revisionAmountR0,
        revisionAmountR1: r1Amt !== undefined ? Number(r1Amt) : existingMatch.revisionAmountR1,
        revisionAmountR2: r2Amt !== undefined ? Number(r2Amt) : existingMatch.revisionAmountR2,
        revisionAmountR3: r3Amt !== undefined ? Number(r3Amt) : existingMatch.revisionAmountR3,
        [`revisionAmount${nextRevCode}`]: newAmount,
        quotationRevisionAmounts: updatedRevAmounts,
        revisions: updatedRevisionsList,
        status: 'Open',
        data: {
          ...(existingMatch.data || {}),
          ...payload.data,
          ...payload,
          originalOwner: originalOwnerName,
          selectedAccountOwner: activeCreatorName,
          accountOwner: activeCreatorName,
          quotationOwner: activeCreatorName,
          quotationOwnerName: activeCreatorName,
          dealOwner: activeCreatorName,
          quoteNumber: updatedQuoteNumber,
          quotationNumber: updatedQuoteNumber,
          revisionCode: nextRevCode,
          revisionNo: nextRevNo,
          r0Amount: r0Amt !== undefined ? String(r0Amt) : existingMatch.data?.r0Amount,
          r1Amount: r1Amt !== undefined ? String(r1Amt) : existingMatch.data?.r1Amount,
          r2Amount: r2Amt !== undefined ? String(r2Amt) : existingMatch.data?.r2Amount,
          r3Amount: r3Amt !== undefined ? String(r3Amt) : existingMatch.data?.r3Amount,
          revisionAmountR0: r0Amt !== undefined ? Number(r0Amt) : existingMatch.revisionAmountR0,
          revisionAmountR1: r1Amt !== undefined ? Number(r1Amt) : existingMatch.revisionAmountR1,
          revisionAmountR2: r2Amt !== undefined ? Number(r2Amt) : existingMatch.revisionAmountR2,
          revisionAmountR3: r3Amt !== undefined ? Number(r3Amt) : existingMatch.revisionAmountR3,
          [`revisionAmount${nextRevCode}`]: newAmount,
          quotationRevisionAmounts: updatedRevAmounts,
          revisions: updatedRevisionsList,
          status: 'Open',
        },
      }

      const updatedResult = await quotationService.update(actor, existingMatch.id, updatePayload)
      await syncQuotationToLeadsAndDeals(updatedResult)
      return updatedResult
    }

    const r0Val = toExplicitNumber(payload.r0Amount) ?? toExplicitNumber(payload.revisionAmountR0) ?? (payload.revisionCode === 'R0' ? uploadQuotationAmount : undefined)
    const r1Val = toExplicitNumber(payload.r1Amount) ?? toExplicitNumber(payload.revisionAmountR1) ?? (payload.revisionCode === 'R1' ? (uploadQuotationAmount ?? toExplicitNumber(payload.totalAmount)) : undefined)
    const r2Val = toExplicitNumber(payload.r2Amount) ?? toExplicitNumber(payload.revisionAmountR2) ?? (payload.revisionCode === 'R2' ? (uploadQuotationAmount ?? toExplicitNumber(payload.totalAmount)) : undefined)
    const r3Val = toExplicitNumber(payload.r3Amount) ?? toExplicitNumber(payload.revisionAmountR3) ?? (payload.revisionCode === 'R3' ? (uploadQuotationAmount ?? toExplicitNumber(payload.totalAmount)) : undefined)

    const initialAmount = r0Val ?? r1Val ?? uploadQuotationAmount ?? toExplicitNumber(payload.totalAmount)
    if (initialAmount === undefined) {
      throw new AppError('R0 Amount is required to create the first quotation revision.', 400)
    }
    const initialRevCode = payload.revisionCode || 'R0'
    const initialRevNo = payload.revisionNo ?? (parseInt(initialRevCode.replace(/\D/g, ''), 10) || 0)

    const constructedRevAmounts = {
      ...(payload.quotationRevisionAmounts || {}),
      ...(r0Val !== undefined ? { R0: Number(r0Val) } : {}),
      ...(r1Val !== undefined ? { R1: Number(r1Val) } : {}),
      ...(r2Val !== undefined ? { R2: Number(r2Val) } : {}),
      ...(r3Val !== undefined ? { R3: Number(r3Val) } : {}),
      [initialRevCode]: toExplicitNumber(payload[`${initialRevCode.toLowerCase()}Amount`]) ?? initialAmount,
    }

    let constructedRevisions = Array.isArray(payload.revisions) && payload.revisions.length > 0 ? [...payload.revisions] : []
    if (constructedRevisions.length === 0) {
      if (r0Val !== undefined && r0Val !== null) {
        constructedRevisions.push({
          revisionCode: 'R0',
          revisionNo: 0,
          amount: Number(r0Val),
          owner: payload.originalOwner || 'Keval V Shah',
          createdBy: actor?.id,
          createdByName: payload.originalOwner || 'Keval V Shah',
          date: payload.quotationDate || new Date().toISOString().slice(0, 10),
          status: 'Open',
        })
      }
      if (initialRevCode !== 'R0') {
        const thisRevAmt = toExplicitNumber(payload[`${initialRevCode.toLowerCase()}Amount`]) ?? (uploadQuotationAmount ?? toExplicitNumber(payload.totalAmount) ?? initialAmount)
        constructedRevisions.push({
          revisionCode: initialRevCode,
          revisionNo: initialRevNo,
          amount: Number(thisRevAmt),
          owner: actor?.name || 'User',
          createdBy: actor?.id,
          createdByName: actor?.name || 'User',
          date: new Date().toISOString().slice(0, 10),
          status: 'Open',
        })
      } else if (constructedRevisions.length === 0) {
        constructedRevisions.push({
          revisionCode: 'R0',
          revisionNo: 0,
          amount: Number(initialAmount),
          owner: actor?.name || 'User',
          createdBy: actor?.id,
          createdByName: actor?.name || 'User',
          date: new Date().toISOString().slice(0, 10),
          status: 'Open',
        })
      }
    }

    const result = await quotationService.create(actor, {
      ...payload,
      status: 'Open',
      revisionCode: initialRevCode,
      revisionNo: initialRevNo,
      r0Amount: r0Val !== undefined ? String(r0Val) : payload.r0Amount,
      r1Amount: r1Val !== undefined ? String(r1Val) : payload.r1Amount,
      r2Amount: r2Val !== undefined ? String(r2Val) : payload.r2Amount,
      r3Amount: r3Val !== undefined ? String(r3Val) : payload.r3Amount,
      revisionAmountR0: r0Val !== undefined ? Number(r0Val) : (payload.revisionAmountR0 ?? (initialRevCode === 'R0' ? initialAmount : 0)),
      revisionAmountR1: r1Val !== undefined ? Number(r1Val) : payload.revisionAmountR1,
      revisionAmountR2: r2Val !== undefined ? Number(r2Val) : payload.revisionAmountR2,
      revisionAmountR3: r3Val !== undefined ? Number(r3Val) : payload.revisionAmountR3,
      quotationRevisionAmounts: constructedRevAmounts,
      revisions: constructedRevisions,
      originalOwner: payload.originalOwner || actor?.name || 'User',
    })
    await syncQuotationToLeadsAndDeals(result)
    try {
      const { findUserById } = require('../repositories/userRepository')
      const assignedUserId = result.assignedTo || actor.id
      const userRecord = assignedUserId ? await findUserById(assignedUserId) : null
      const ownerName = userRecord?.name || result.data?.selectedAccountOwner || result.data?.quotationOwner || ''
      const ownerCode = userRecord?.ownerCode || result.ownerCode || result.data?.ownerCode || result.data?.customerOwnerCode || ''

      const customerService = require('./customerService')
      const customerPayload = {
        name: result.customerName || result.companyName || result.title || 'Quotation Customer',
        accountId: result.customerId || null,
        email: result.data?.email || result.data?.organizationEmail || null,
        phone: result.data?.telephone || result.data?.phone || result.data?.organizationPhone || null,
        company: result.companyName || result.customerName || null,
        assignedTo: assignedUserId,
        customerOwner: ownerName,
        customerOwnerName: ownerName,
        customerOwnerDisplay: ownerName,
        customerOwnerCode: ownerCode,
        customerStatus: 'pending',
        customerCategory: 'SWATI',
        contacts: [],
        documents: []
      };
      
      delete customerPayload.data;
      
      await customerService.create(actor, customerPayload)
    } catch (err) {
      console.warn('Could not auto-create customer upon quotation generation', err)
    }
    return result
  },
  approveQuotation: async (actor, id, payload = {}) => {
    const existing = await quotationService.get(actor, id)
    if (!existing) {
      throw new AppError('Quotation not found.', 404)
    }

    const targetRevCode = payload.revisionCode || existing.revisionCode || 'R1'
    const updatedRevisions = Array.isArray(existing.revisions)
      ? [...existing.revisions]
      : (Array.isArray(existing.data?.revisions) ? [...existing.data.revisions] : [])

    if (updatedRevisions.length > 0) {
      updatedRevisions.forEach((rev) => {
        if (rev.revisionCode === targetRevCode || (!payload.revisionCode && rev.revisionCode === existing.revisionCode)) {
          rev.status = 'Approved'
        }
      })
    } else {
      const approvedAmount = getExplicitRevisionAmount(existing, targetRevCode)
      updatedRevisions.push({
        revisionCode: targetRevCode,
        amount: hasExplicitValue(approvedAmount) ? Number(approvedAmount) : 0,
        date: new Date().toISOString().slice(0, 10),
        status: 'Approved',
      })
    }

    const updateData = {
      status: 'Approved',
      revisionCode: targetRevCode,
      revisions: updatedRevisions,
      data: {
        ...(existing.data || {}),
        status: 'Approved',
        revisionCode: targetRevCode,
        revisions: updatedRevisions,
      },
      updatedAt: new Date().toISOString(),
    }

    const result = await quotationService.update(actor, id, updateData)
    await syncQuotationToLeadsAndDeals(result)
    return result
  },
  update: async (actor, id, payload) => {
    const isAddingRevision = Boolean(payload?.revisionCode && payload.revisionCode !== 'R0')
    const isOwnerSelfUpdate = Boolean(actor?.name && (payload?.selectedAccountOwner === actor.name || payload?.accountOwner === actor.name))
    const isAuthorized = isSalesExecutiveEditAuthorized(actor) || isAddingRevision || isOwnerSelfUpdate

    if ((payload?.selectedAccountOwner !== undefined || payload?.accountOwner !== undefined || payload?.['data.selectedAccountOwner'] !== undefined) && !isAuthorized) {
      throw new AppError('Only Keval V Shah, Parth, and Rushabh are authorized to edit the Sales Executive.', 403)
    }
    const result = await quotationService.update(actor, id, payload)
    await syncQuotationToLeadsAndDeals(result)
    return result
  },
  list: async (actor, filters = {}) => {
    const isolatedActor = applyStrictIsolation(actor)
    const baseList = await quotationService.list(isolatedActor, filters)
    if (isolatedActor.role === 'admin') return baseList

    try {
      const { getMongoModel } = require('../models/mongoModels')
      const QuotationModel = getMongoModel('quotations')
      const userName = actor?.name || ''
      if (QuotationModel && userName) {
        const extraFilter = {
          $or: [
            { dealOwner: userName },
            { 'data.dealOwner': userName },
            { selectedAccountOwner: userName },
            { 'data.selectedAccountOwner': userName },
            { quotationOwner: userName },
            { 'data.quotationOwner': userName },
            { quotationOwnerName: userName },
            { 'data.quotationOwnerName': userName },
          ],
        }

        const LeadModel = getMongoModel('leads')
        const actorId = actor?.id
        if (LeadModel && (actorId || userName)) {
          const reassignedLeads = await LeadModel.find(
            {
              $and: [
                {
                  $or: [
                    { lastReassignedAt: { $exists: true, $ne: null } },
                    { reassignedBy: { $exists: true, $ne: null } },
                    { reassignedByUserId: { $exists: true, $ne: null } },
                    { reassignedByUserIds: { $exists: true, $ne: [] } },
                    { 'ownershipHistory.0': { $exists: true } },
                  ],
                },
                {
                  $or: [
                    ...(actorId ? [{ ownerUserId: actorId }, { assignedTo: actorId }, { assignedUserId: actorId }] : []),
                    ...(userName ? [{ accountOwner: userName }, { accountOwnerName: userName }, { 'formData.accountOwner': userName }, { 'formData.accountOwnerName': userName }] : []),
                  ],
                },
              ],
            },
            { quotationNumber: 1, quoteNumber: 1, latestQuotationNumber: 1, 'formData.quotationNumber': 1 }
          ).lean()

          const reassignedQuoteNumbers = Array.from(new Set(reassignedLeads.map((l) => (
            l.quotationNumber || l.quoteNumber || l.latestQuotationNumber || l.formData?.quotationNumber || ''
          )).filter(Boolean)))

          if (reassignedQuoteNumbers.length > 0) {
            extraFilter.$or.push(
              { quoteNumber: { $in: reassignedQuoteNumbers } },
              { quotationNumber: { $in: reassignedQuoteNumbers } },
              { 'data.quoteNumber': { $in: reassignedQuoteNumbers } },
              { 'data.quotationNumber': { $in: reassignedQuoteNumbers } }
            )
          }
        }

        const extraDocs = await QuotationModel.find(extraFilter).lean()
        const { mapMongoDocument } = require('../utils/mongoRecordMapper')
        const mappedExtras = extraDocs.map(mapMongoDocument)
        const existingIds = new Set(baseList.map((q) => String(q.id || q._id || '')))
        const combined = [...baseList]
        mappedExtras.forEach((extra) => {
          const idStr = String(extra.id || extra._id || '')
          if (idStr && !existingIds.has(idStr)) {
            existingIds.add(idStr)
            combined.push(extra)
          }
        })
        return combined
      }
    } catch (e) {
      // fallback to baseList
    }
    return baseList
  },
  get: (actor, id) => quotationService.get(applyStrictIsolation(actor), id),
  search: (actor, query) => quotationService.search(applyStrictIsolation(actor), query),
  getQuotationContextDetails: async (actor, queryParams = {}) => {
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    const Customer = getMongoModel('customers')
    const quotationRepo = require('../repositories/quotationRepository')

    const targetAccountId = String(queryParams.accountId || queryParams.selectedAccountId || '').trim()
    const targetAccountNumber = String(queryParams.accountNumber || queryParams.accountNo || '').trim()
    const targetDealId = String(queryParams.dealId || queryParams.sourceDealId || queryParams.dealNumber || '').trim()
    const context = queryParams.quotationContext || (targetDealId ? 'deal' : 'account')

    const buildIdQuery = (targetId, extraStringFields = []) => {
      return buildSafeMongoIdQuery(targetId, extraStringFields)
    }

    let accountDoc = null
    const accQuery = buildIdQuery(targetAccountId || targetAccountNumber, ['accountNumber', 'accountNo'])
    if (accQuery) {
      accountDoc = await Lead.findOne(accQuery).lean()
      if (!accountDoc) {
        accountDoc = await Customer.findOne(accQuery).lean()
      }
    }

    let dealDoc = null
    const dealQuery = buildIdQuery(targetDealId, ['dealNumber'])
    if (dealQuery) {
      dealDoc = await Deal.findOne(dealQuery).lean()
    }

    if (!accountDoc && dealDoc) {
      const linkedAccId = dealDoc.accountId || dealDoc.data?.accountId || dealDoc.customerId || dealDoc.data?.customerId
      const linkedAccQuery = buildIdQuery(linkedAccId, ['accountNumber'])
      if (linkedAccQuery) {
        accountDoc = await Lead.findOne(linkedAccQuery).lean()
        if (!accountDoc) {
          accountDoc = await Customer.findOne(linkedAccQuery).lean()
        }
      }
    }

    const accNum = accountDoc?.accountNumber || accountDoc?.accountNo || accountDoc?.formData?.accountNumber || targetAccountNumber

    const dealIdCandidates = new Set()
    if (targetDealId) dealIdCandidates.add(targetDealId)
    if (dealDoc) {
      if (dealDoc._id) dealIdCandidates.add(String(dealDoc._id))
      if (dealDoc.id) dealIdCandidates.add(String(dealDoc.id))
      if (dealDoc.legacyId) dealIdCandidates.add(String(dealDoc.legacyId))
      if (dealDoc.dealNumber) dealIdCandidates.add(String(dealDoc.dealNumber))
    }

    const allQuotes = await quotationRepo.listAll()
    const targetCompName = String(accountDoc?.name || accountDoc?.company || accountDoc?.formData?.name || '').trim().toLowerCase()

    const matchingQuotes = allQuotes.filter((q) => {
      const qDealId = String(q.dealId || q.data?.dealId || q.sourceDealId || q.data?.sourceDealId || q.dealNumber || q.data?.dealNumber || q.raw?.dealId || '').trim()
      const qAccId = String(q.customerId || q.selectedAccountId || q.data?.selectedAccountId || q.data?.customerId || '').trim()
      const qAccNum = String(q.clientAccountNumber || q.data?.clientAccountNumber || '').trim()
      const qCompName = String(q.companyName || q.customerName || q.data?.companyName || q.data?.customerName || '').trim().toLowerCase()
      const qContext = String(q.quotationContext || q.data?.quotationContext || (qDealId ? 'deal' : 'account')).trim().toLowerCase()

      if (context === 'deal') {
        if (qDealId && dealIdCandidates.size > 0 && dealIdCandidates.has(qDealId)) return true
        return false
      }

      if (qContext === 'deal') return false

      if (targetAccountId) return Boolean(qAccId && qAccId === targetAccountId)
      if (accNum && qAccNum && qAccNum === accNum) return true
      if (!targetAccountId && !accNum && targetCompName && qCompName && qCompName === targetCompName) return true
      return false
    }).sort((a, b) => (a.revisionNo ?? 0) - (b.revisionNo ?? 0))

    const savedRevisions = {}

    matchingQuotes.forEach((q) => {
      getSavedRevisionNumbers(q).forEach((revisionNumber) => {
        const code = `R${revisionNumber}`
        const explicitAmount = getExplicitRevisionAmount(q, code)
        if (hasExplicitValue(explicitAmount)) savedRevisions[code] = explicitAmount
      })
    })

    const isR0Locked = hasExplicitValue(savedRevisions.R0)
    const isR1Locked = hasExplicitValue(savedRevisions.R1)
    const isR2Locked = hasExplicitValue(savedRevisions.R2)
    const isR3Locked = hasExplicitValue(savedRevisions.R3)

    const latestQuote = matchingQuotes.length > 0 ? matchingQuotes[matchingQuotes.length - 1] : null
    const savedRevisionNumbers = Object.keys(savedRevisions)
      .map((code) => parseRevisionNumber(code))
      .filter((number) => number !== null)
    const currentRevisionNumber = savedRevisionNumbers.length > 0 ? Math.max(...savedRevisionNumbers) : null
    const currentRevisionCode = currentRevisionNumber === null ? null : `R${currentRevisionNumber}`
    const quotationStatus = String(latestQuote?.status || latestQuote?.data?.status || 'Open')
    const isApproved = quotationStatus.toLowerCase() === 'approved'
    const nextRevisionCode = isApproved
      ? null
      : `R${currentRevisionNumber === null ? 0 : currentRevisionNumber + 1}`

    const productName = latestQuote?.productName || latestQuote?.data?.productName || dealDoc?.productName || dealDoc?.data?.productName || accountDoc?.productName || accountDoc?.formData?.productName || accountDoc?.productCategory || ''
    const productGroup = latestQuote?.productGroup || latestQuote?.data?.productGroup || dealDoc?.productGroup || dealDoc?.data?.productGroup || accountDoc?.productGroup || accountDoc?.formData?.productGroup || 'Non TTA'
    const ttaOrg = latestQuote?.ttaOrg || latestQuote?.data?.ttaOrg || dealDoc?.ttaOrg || dealDoc?.data?.ttaOrg || accountDoc?.ttaOrg || accountDoc?.formData?.ttaOrg || 'Abp'
    const hsn = latestQuote?.hsn || latestQuote?.data?.hsn || dealDoc?.hsn || dealDoc?.data?.hsn || accountDoc?.hsn || accountDoc?.formData?.hsn || ''
    const projectName = latestQuote?.projectName || latestQuote?.data?.projectName || dealDoc?.projectName || dealDoc?.data?.projectName || accountDoc?.projectName || accountDoc?.formData?.projectName || accountDoc?.name || ''
    const architectName = latestQuote?.architectName || latestQuote?.data?.architectName || dealDoc?.architectName || dealDoc?.data?.architectName || accountDoc?.architectName || accountDoc?.formData?.architectName || ''
    const pmcName = latestQuote?.pmcName || latestQuote?.data?.pmcName || dealDoc?.pmcName || dealDoc?.data?.pmcName || accountDoc?.pmcName || accountDoc?.formData?.pmcName || ''

    return {
      savedRevisions,
      locks: {
        isR0Locked,
        isR1Locked,
        isR2Locked,
        isR3Locked,
      },
      autofill: {
        productName,
        productGroup,
        ttaOrg,
        hsn,
        projectName,
        architectName,
        pmcName,
        clientAccountNumber: accountDoc?.accountNumber || accountDoc?.formData?.accountNumber || '',
        companyName: context === 'deal'
          ? (
              accountDoc?.name ||
              accountDoc?.company ||
              accountDoc?.customerName ||
              accountDoc?.formData?.name ||
              accountDoc?.formData?.companyName ||
              dealDoc?.customerName ||
              dealDoc?.accountName ||
              dealDoc?.companyName ||
              dealDoc?.linkedAccountName ||
              dealDoc?.data?.customerName ||
              dealDoc?.data?.accountName ||
              dealDoc?.data?.companyName ||
              dealDoc?.data?.linkedAccountName ||
              ''
            ).trim()
          : (
              accountDoc?.name ||
              accountDoc?.company ||
              accountDoc?.formData?.name ||
              ''
            ).trim(),
        contactPerson: accountDoc?.contactPerson || accountDoc?.formData?.contactPerson || '',
        telephone: accountDoc?.contactMobile || accountDoc?.contactPhone || accountDoc?.phone || accountDoc?.formData?.phone || '',
        email: accountDoc?.contactEmail || accountDoc?.email || accountDoc?.formData?.email || '',
        gstin: accountDoc?.gstin || accountDoc?.formData?.gstin || '',
        stateCode: accountDoc?.stateCode || accountDoc?.formData?.stateCode || '',
      },
      existingQuotesCount: matchingQuotes.length,
      currentRevisionCode,
      currentRevisionNumber,
      quotationStatus,
      nextRevisionCode,
      nextRevisionAllowed: !isApproved,
    }
  },
  bulkImportQuotations: async (actor, quotations = []) => {
    if (!Array.isArray(quotations) || quotations.length === 0) {
      return { count: 0, insertedCount: 0, duplicateCount: 0 };
    }

    const { getMongoModel } = require('../models/mongoModels');
    const User = getMongoModel('users');

    let allUsers = [];
    try {
      allUsers = await User.find({ frontendDeleted: { $ne: true } }).lean();
    } catch (_) {}

    const userByOwnerCode = new Map();
    const userByName = new Map();
    const userByEmail = new Map();

    allUsers.forEach((u) => {
      const code = String(u.ownerCode || u.owner_code || u.employeeId || '').trim();
      if (code) userByOwnerCode.set(code, u);
      const name = String(u.name || u.username || '').trim().toLowerCase();
      if (name) userByName.set(name, u);
      const email = String(u.email || '').trim().toLowerCase();
      if (email) userByEmail.set(email, u);
    });

    const cleanStr = (val) => {
      if (val === null || val === undefined) return '';
      const str = String(val).trim();
      if (str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined') return '';
      return str;
    };

    const cleanNum = (val) => {
      if (val === null || val === undefined) return 0;
      const num = Number(String(val).replace(/[^0-9.-]+/g, ''));
      return isNaN(num) ? 0 : num;
    };

    const parseDateSafe = (val) => {
      if (!val) return new Date().toISOString();
      try {
        const str = String(val).trim();
        if (!str) return new Date().toISOString();
        const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
        if (dmy) {
          const d = new Date(`${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}T00:00:00.000Z`);
          if (!isNaN(d.getTime())) return d.toISOString();
        }
        const d = new Date(str);
        if (!isNaN(d.getTime())) return d.toISOString();
      } catch (_) {}
      return new Date().toISOString();
    };

    const safeDateStr = (rawVal) => {
      if (!rawVal) return new Date().toISOString().slice(0, 10);
      const str = String(rawVal).trim();
      const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (dmy) {
        return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      }
      const d = new Date(str);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
      return str;
    };

    let existingDocs = [];
    try {
      existingDocs = quotationRepository.listAll ? await quotationRepository.listAll() : [];
    } catch (_) {}

    const existingQuoteNumbers = new Set(
      existingDocs
        .map((d) => String(d.quotationNumber || d.quoteNumber || d.data?.quotationNumber || d.data?.quoteNumber || '').trim().toLowerCase())
        .filter(Boolean)
    );

    let count = 0;
    let duplicateCount = 0;
    let insertedCount = 0;

    for (const raw of quotations) {
      count++;
      const rawQuoteNo = cleanStr(
        raw.oldQuotationNumber ||
        raw.oldQuoteNumber ||
        raw['Old Quotation Number'] ||
        raw['Old Quotation No'] ||
        raw['Old Quote No'] ||
        raw.quotationNumber ||
        raw.quoteNumber ||
        raw['Quotation Number'] ||
        raw['Quotation No'] ||
        raw['Quote Number'] ||
        raw['Quote No'] ||
        raw.data?.oldQuotationNumber ||
        raw.data?.quotationNumber ||
        ''
      );

      const isDuplicate = Boolean(rawQuoteNo && existingQuoteNumbers.has(rawQuoteNo.toLowerCase()));
      if (isDuplicate) duplicateCount++;

      const rawOwner = cleanStr(
        raw.quotationAddedBy ||
        raw['Quotation Added By'] ||
        raw.addedBy ||
        raw['Added By'] ||
        raw.quotationOwner ||
        raw.ownerName ||
        raw['Quotation Owner'] ||
        raw.owner ||
        raw.salesPerson ||
        ''
      );
      const matchedUser = userByName.get(rawOwner.toLowerCase())
        || (raw.ownerCode ? userByOwnerCode.get(String(raw.ownerCode)) : null)
        || userByEmail.get(rawOwner.toLowerCase())
        || (raw.email ? userByEmail.get(String(raw.email).trim().toLowerCase()) : null)
        || (raw['Email'] ? userByEmail.get(String(raw['Email']).trim().toLowerCase()) : null)
        || (actor?.id ? allUsers.find((u) => String(u._id || u.id) === String(actor.id)) : null);
      const ownerName = matchedUser?.name || rawOwner || actor?.name || 'Admin';
      const ownerCode = matchedUser?.ownerCode || raw.ownerCode || '';
      const userId = matchedUser ? String(matchedUser._id || matchedUser.id || '') : String(actor?.id || '');

      // Identify Brand & Logo dynamically mail-ID wise (same process as live quotes)
      const userEmail = String(matchedUser?.email || actor?.email || '').toLowerCase();
      const userCompany = String(matchedUser?.company || '').toLowerCase();
      const isLumos = userEmail.includes('lumos') || userCompany === 'lumos' || Number(matchedUser?.companyId) === 2;

      const resolvedBrandKey = isLumos ? 'lumos' : 'swati';
      const resolvedProfileKey = isLumos ? 'lumos-building' : 'swati-switch';
      const resolvedProfileName = isLumos ? 'LUMOS' : 'SWATI';
      const resolvedLogoAsset = isLumos ? 'lumos' : 'swati';
      const resolvedCompanyId = isLumos ? 2 : (Number(actor?.companyId) || 1);

      const orgDetails = isLumos ? {
        organizationName: 'Lumos Building Automation Pvt Ltd',
        organizationLegalName: 'Lumos Building Automation Pvt. Ltd.',
        organizationAddress: 'Vadodara, Gujarat, India',
        organizationEmail: matchedUser?.email || 'sales@lumosbuildingautomation.com',
        organizationPhone: '+91 265 4000 222',
        organizationGstin: '24AAECL9020K1ZY',
        organizationStateCode: '24',
        website: 'www.lumosbuildingautomation.com',
      } : {
        organizationName: 'Swati Switchgears India Pvt Ltd',
        organizationLegalName: 'Swati Switchgears (India) Pvt. Ltd.',
        organizationAddress: '36 Shubhlaxmi Industrial Estate, Sarkhej Bavla Road, Changodar, Ahmedabad - 382210',
        organizationEmail: matchedUser?.email || 'keval@swatiswitchgears.com',
        organizationPhone: '9913536307',
        organizationGstin: '24AAACZ0615P1Z7',
        organizationStateCode: '24',
        website: 'www.swatiswitchgears.com',
      };

      const companyName = cleanStr(raw.companyName || raw['Company Name'] || raw.customerName || raw.clientName || '');
      const accountName = cleanStr(raw.accountName || raw['Account Name'] || companyName);
      const projectName = cleanStr(raw.projectName || raw['Project Name'] || raw.dealName || raw['Deal Name'] || 'General Enquiry');
      const contactPerson = cleanStr(raw.contactPerson || raw['Contact Person'] || raw.contact || raw['Contact'] || '');
      const validUntil = cleanStr(raw.validUntil || raw['Quotation Valid Until'] || raw['Valid Until'] || raw.expiryDate || '');
      const amount = cleanNum(raw.amount || raw['Quotation Total'] || raw['Total Amount'] || raw['Amount'] || raw.totalAmount || 0);
      const status = cleanStr(raw.status || raw['Status'] || 'Open') || 'Open';
      const rawQuotationDate = cleanStr(
        raw.oldQuotationDate ||
        raw.oldDate ||
        raw['Old Quotation Date'] ||
        raw['Old Date'] ||
        raw.quotationDate ||
        raw.date ||
        raw['Quotation Date'] ||
        raw['Date'] ||
        ''
      );

      const quotationNumber = rawQuoteNo;
      const quotationDate = safeDateStr(rawQuotationDate);
      const isoCreatedAt = parseDateSafe(rawQuotationDate);

      // Revision code and revision hierarchy identical to generated quotations
      const revMatch = String(quotationNumber || '').match(/-(R\d+)$/i);
      const initialRevCode = revMatch ? revMatch[1].toUpperCase() : 'R0';
      const initialRevNo = revMatch ? parseInt(revMatch[1].slice(1), 10) : 0;
      const initialRevAmount = amount || 0;
      const initialRevisionItem = {
        revisionCode: initialRevCode,
        revisionNo: initialRevNo,
        amount: initialRevAmount,
        date: quotationDate || new Date().toISOString().slice(0, 10),
        status: status || 'Open',
      };

      const docToInsert = {
        ...orgDetails,
        oldQuotationNumber: quotationNumber,
        oldQuoteNumber: quotationNumber,
        oldQuotationDate: quotationDate,
        oldDate: quotationDate,
        quotationNumber,
        quoteNumber: quotationNumber,
        quotationDate,
        date: quotationDate,
        title: projectName || companyName || 'Imported Quotation',
        customerName: companyName,
        clientName: companyName,
        companyName,
        accountName,
        projectName,
        contactPerson,
        validUntil,
        status,
        amount: initialRevAmount,
        totalAmount: initialRevAmount,
        taxAmount: 0,
        discountAmount: 0,
        currency: 'INR',
        lineItems: [],
        notes: '',
        ownerName,
        quotationOwner: ownerName,
        addedByName: ownerName,
        ownerCode,
        userId,
        createdBy: actor?.id || null,
        ownerUserId: actor?.id || null,
        companyId: resolvedCompanyId,
        brandKey: resolvedBrandKey,
        profileKey: resolvedProfileKey,
        profileName: resolvedProfileName,
        logoAsset: resolvedLogoAsset,
        logoType: 'image',
        revisionCode: initialRevCode,
        revisionNo: initialRevNo,
        r0Amount: initialRevCode === 'R0' ? initialRevAmount : 0,
        revisionAmountR0: initialRevCode === 'R0' ? initialRevAmount : 0,
        quotationRevisionAmounts: { [initialRevCode]: initialRevAmount },
        revisions: [initialRevisionItem],
        isOldQuotation: true,
        isExcelImport: true,
        isDuplicate,
        data: {
          ...raw,
          ...orgDetails,
          brandKey: resolvedBrandKey,
          profileKey: resolvedProfileKey,
          profileName: resolvedProfileName,
          logoAsset: resolvedLogoAsset,
          logoType: 'image',
          revisionCode: initialRevCode,
          revisionNo: initialRevNo,
          r0Amount: initialRevCode === 'R0' ? initialRevAmount : 0,
          revisionAmountR0: initialRevCode === 'R0' ? initialRevAmount : 0,
          quotationRevisionAmounts: { [initialRevCode]: initialRevAmount },
          revisions: [initialRevisionItem],
          status,
          currency: 'INR',
          validUntil,
          lineItems: [],
          oldQuotationNumber: quotationNumber,
          oldQuoteNumber: quotationNumber,
          oldQuotationDate: quotationDate,
          oldDate: quotationDate,
          quotationNumber,
          quoteNumber: quotationNumber,
          quotationDate,
          clientName: companyName,
          companyName,
          accountName,
          projectName,
          contactPerson,
          amount: initialRevAmount,
          totalAmount: initialRevAmount,
          selectedAccountOwner: ownerName,
          ownerName,
          quotationOwner: ownerName,
          quotationAddedBy: ownerName,
          quotationContext: 'account',
          isOldQuotation: true,
          isExcelImport: true,
          isDuplicate,
        },
        createdAt: isoCreatedAt,
        updatedAt: new Date().toISOString(),
      };

      try {
        await quotationRepository.create(docToInsert);
        insertedCount++;
        if (quotationNumber) existingQuoteNumbers.add(quotationNumber.toLowerCase());
      } catch (itemErr) {
        console.error(`Failed to insert imported quotation ${quotationNumber || count}:`, itemErr?.message || itemErr);
      }
    }

    return { count, insertedCount, duplicateCount };
  },
}
module.exports.normalizeLineItems = normalizeLineItems
