const leadRepository = require('../repositories/leadRepository')
const userRepository = require('../repositories/userRepository')
const dealService = require('./dealService')
const customerService = require('./customerService')
const convertedDealRepository = require('../repositories/convertedDealRepository')
const { AppError } = require('../utils/appError')
const { getSocketServer } = require('../socket/socketServer')
const { SOCKET_EVENTS } = require('../socket/socketEvents')
const { createLeadNotificationMessage, notifyUsers } = require('./notificationService')
const remarkService = require('./remarkService')
const { applyOwnershipMetadata, assertRecordAccess, isPrivilegedRole, toNumberOrNull } = require('../security/accessScope')
const { getCrmGroupOwnerCodesForUser, getCrmOwnerRecord } = require('../features/crmUserDirectory')

const normalizeLeadId = (leadId) => {
  const parsed = toNumberOrNull(leadId)
  if (parsed === null) {
    throw new AppError('Lead id is invalid.', 400)
  }

  return parsed
}

const normalizeOwnerNameInput = (value) => String(value || '')
  .trim()
  .replace(/^\d+\s*-\s*/u, '')

const normalizeOwnerCodeInput = (value) => {
  const parsedValue = Number.parseInt(String(value || '').replace(/[^\d]/g, ''), 10)
  return Number.isFinite(parsedValue) ? parsedValue : null
}

const ALLOWED_CUSTOMER_TYPES = [
  'Consultant',
  'Contractor',
  'End-User',
  'Internal Lead',
  'OEM',
  'Project Manager',
]

const resolveCustomerType = (val) => {
  if (!val || typeof val !== 'string') return ''
  const trimmed = val.trim()
  if (!trimmed) return ''
  const lower = trimmed.toLowerCase()
  if (lower === 'swati' || lower === 'marketing swati' || lower === 'prospect') return ''
  const match = ALLOWED_CUSTOMER_TYPES.find((item) => item.toLowerCase() === lower)
  return match || trimmed
}

const emitConvertedDealRealtime = (action, convertedDeal, actor) => {
  const socketServer = getSocketServer()
  if (!socketServer || !convertedDeal) return

  const payload = {
    action,
    record: convertedDeal,
    recordId: convertedDeal.id,
    entityType: 'converted-deal',
    actor: { id: actor.id, name: actor.name, role: actor.role },
  }

  socketServer.emitToAdmins(`converted-deal:${action}`, payload)
  const assignedUserId = convertedDeal.assignedTo || convertedDeal.ownerUserId || convertedDeal.createdBy
  if (assignedUserId) {
    socketServer.emitToUser(assignedUserId, `converted-deal:${action}`, payload)
  }
}

const resolveAssignedUser = async (payload = {}, actor) => {
  const ownerName = normalizeOwnerNameInput(payload.accountOwner || payload.ownerName || '')
  if (ownerName) {
    const user = await userRepository.findUserByName(ownerName)
    if (user) {
      return user
    }
  }

  if (payload.assignedTo) {
    try {
      const userById = await userRepository.findUserById(payload.assignedTo)
      if (userById) return userById
    } catch (err) {
      // ignore cast error
    }
  }

  return actor.role === 'user'
    ? userRepository.findUserById(actor.id)
    : null
}

const resolveAccountScope = async (actor, { includeGroupScope = true } = {}) => {
  if (isPrivilegedRole(actor.role) || !includeGroupScope) {
    return {
      actor,
      queryOptions: { companyWide: isPrivilegedRole(actor.role) },
    }
  }

  const scopeOwnerCodes = await getCrmGroupOwnerCodesForUser(actor)
  const groupUsers = scopeOwnerCodes.length
    ? await userRepository.findUsersByOwnerCodes(scopeOwnerCodes, actor.companyId)
    : []
  const scopeUserIds = Array.from(new Set([
    actor.id,
    ...groupUsers.map((entry) => entry.id),
  ].filter(Boolean)))

  const scopedActor = {
    ...actor,
    scopeUserIds,
    scopeOwnerCodes,
  }

  return {
    actor: scopedActor,
    queryOptions: {
      companyWide: false,
      scopeUserIds,
      scopeOwnerCodes,
    },
  }
}

const isLeadCreatedByActor = (lead = {}, actor = {}) => {
  if (isPrivilegedRole(actor.role)) return true
  const actorId = String(actor.id || '')
  const actorName = String(actor.name || '')
  
  const hasIdMatch = [
    lead.createdBy,
    lead.createdByUserId,
    lead.userId,
    lead.formData?.userId,
    lead.formData?.createdByUserId,
    lead.assignedTo,
    lead.assignedUserId,
    lead.ownerId,
    lead.ownerUserId,
  ].map((value) => String(value || '')).filter(Boolean).includes(actorId)

  const hasNameMatch = actorName && [
    lead.accountOwner,
    lead.accountOwnerName,
    lead.ownerName,
    lead.assignedUser?.name,
    lead.formData?.accountOwner,
    lead.formData?.ownerName
  ].map((value) => String(value || '')).filter(Boolean).includes(actorName)

  return hasIdMatch || hasNameMatch
}

const buildLeadPayload = async (payload = {}, actor, existingLead = null) => {
  const sanitizedPayload = { ...payload }
  delete sanitizedPayload.accountNumber
  delete sanitizedPayload.accountNo
  delete sanitizedPayload.account_no

  const assignedUser = await resolveAssignedUser(sanitizedPayload, actor)
  const requestedOwnerCode = normalizeOwnerCodeInput(
    payload.accountOwnerCode
    || payload.ownerCode
    || existingLead?.accountOwnerCode
    || existingLead?.ownerCode
  )
  const ownerRecord = await getCrmOwnerRecord(
    requestedOwnerCode
    || sanitizedPayload.accountOwner
    || sanitizedPayload.ownerName
    || assignedUser?.ownerCode
    || assignedUser?.name
    || existingLead?.accountNo
    || existingLead?.accountOwner
  )
  const ownerName = normalizeOwnerNameInput(
    ownerRecord?.name
    || sanitizedPayload.accountOwner
    || sanitizedPayload.ownerName
    || assignedUser?.name
    || existingLead?.accountOwner
    || ''
  )
  const ownerCode = ownerRecord?.ownerCode || requestedOwnerCode || assignedUser?.ownerCode || existingLead?.accountOwnerCode || null
  const accountNo = existingLead?.accountNo
    || existingLead?.accountNumber
    || payload.accountNo
    || payload.accountNumber
    || payload.account_no
    || null
  const isNotQuotedPayload = sanitizedPayload.stage === 'not_quoted' || sanitizedPayload.status === 'not_quoted' || sanitizedPayload.accountStatus === 'not_quoted' || sanitizedPayload.status === 'Not Quoted' || sanitizedPayload.stage === 'Not Quoted'
  const isPoConvertedStage = sanitizedPayload.stage === 'convert_to_po' || sanitizedPayload.status === 'convert_to_po' || sanitizedPayload.accountStatus === 'PO Converted' || sanitizedPayload.accountStatus === 'convert_to_po'
  const isExistingSourceProject = sanitizedPayload.creationMode === 'existing-source-project'
  const resolvedPoValue = String(sanitizedPayload.poValue ?? existingLead?.poValue ?? existingLead?.formData?.poValue ?? '').trim()
  if (isPoConvertedStage && !resolvedPoValue && !isExistingSourceProject) {
    throw new AppError('PO Value is required to convert account to PO Converted status.', 400)
  }

  const hasReasonForLost = Object.prototype.hasOwnProperty.call(sanitizedPayload, 'reasonForLost') || Object.prototype.hasOwnProperty.call(sanitizedPayload, 'reasonForLostOrder')
  const resolvedReasonForLost = hasReasonForLost
    ? (sanitizedPayload.reasonForLost || sanitizedPayload.reasonForLostOrder || '')
    : (existingLead?.reasonForLost || existingLead?.reasonForLostOrder || existingLead?.formData?.reasonForLost || existingLead?.formData?.reasonForLostOrder || '')

  const isQuotationSentPayload = sanitizedPayload.stage === 'quotation_sent' || sanitizedPayload.status === 'quotation_sent' || sanitizedPayload.accountStatus === 'Quotation Sent' || sanitizedPayload.accountStatus === 'quotation_sent' || sanitizedPayload.accountState === 'Quotation Sent' || sanitizedPayload.accountState === 'quotation_sent'
  const isRejectedStage = sanitizedPayload.stage === 'rejected' || sanitizedPayload.status === 'rejected' || sanitizedPayload.accountStatus === 'Rejected' || sanitizedPayload.accountStatus === 'rejected' || Boolean(sanitizedPayload.reasonForLost) || Boolean(sanitizedPayload.reasonForLostOrder)
  const isOnlyPoValueUpdate = Boolean(sanitizedPayload.isOnlyPoValueUpdate)
  const shouldPreserveStatus = Boolean(sanitizedPayload.preserveStatus) || isOnlyPoValueUpdate
  const targetStatus = shouldPreserveStatus
    ? (existingLead?.status || sanitizedPayload.accountState || sanitizedPayload.status || 'pending')
    : (isExistingSourceProject
        ? 'new'
        : (isNotQuotedPayload
            ? 'not_quoted'
            : (isQuotationSentPayload
                ? 'quotation_sent'
                : (isPoConvertedStage
                    ? 'convert_to_po'
                    : (isRejectedStage
                        ? 'rejected'
                        : (sanitizedPayload.accountState || sanitizedPayload.status || existingLead?.status || 'pending'))))))
  const targetAccountStatus = shouldPreserveStatus
    ? (existingLead?.accountStatus || sanitizedPayload.accountStatus || existingLead?.formData?.accountStatus || 'Pending')
    : (isExistingSourceProject
        ? 'new'
        : (isNotQuotedPayload
            ? 'not_quoted'
            : (isQuotationSentPayload
                ? 'Quotation Sent'
                : (isPoConvertedStage
                    ? 'convert_to_po'
                    : (isRejectedStage
                        ? 'Rejected'
                        : (sanitizedPayload.accountStatus || existingLead?.accountStatus || existingLead?.formData?.accountStatus || 'Pending'))))))
  const targetAccountState = shouldPreserveStatus
    ? (existingLead?.accountState || sanitizedPayload.accountState || existingLead?.formData?.accountState || 'Pending')
    : (isExistingSourceProject
        ? 'new'
        : (isNotQuotedPayload
            ? 'not_quoted'
            : (isQuotationSentPayload
                ? 'Quotation Sent'
                : (isPoConvertedStage
                    ? (sanitizedPayload.accountState || 'convert_to_po')
                    : (isRejectedStage
                        ? 'rejected'
                        : (sanitizedPayload.accountState || existingLead?.accountState || existingLead?.formData?.accountState || 'Pending'))))))
  const targetStage = shouldPreserveStatus
    ? (existingLead?.stage || 'new')
    : (isExistingSourceProject
        ? 'new'
        : (isNotQuotedPayload
            ? 'not_quoted'
            : (isQuotationSentPayload
                ? 'quotation_sent'
                : (isPoConvertedStage
                    ? 'convert_to_po'
                    : (isRejectedStage
                        ? 'rejected'
                        : (sanitizedPayload.stage || existingLead?.stage || 'new'))))))
  const resolvedPanelAssemblies = sanitizedPayload.panelAssemblies !== undefined
    ? sanitizedPayload.panelAssemblies
    : (existingLead?.panelAssemblies || existingLead?.formData?.panelAssemblies || [])

  const resolvedExplicitPoValue = sanitizedPayload.poValue !== undefined
    ? sanitizedPayload.poValue
    : (sanitizedPayload.dealValue !== undefined
        ? sanitizedPayload.dealValue
        : (existingLead?.poValue !== undefined
            ? existingLead?.poValue
            : (existingLead?.dealValue !== undefined
                ? existingLead?.dealValue
                : (existingLead?.formData?.poValue !== undefined ? existingLead?.formData?.poValue : null))))

  const nowIso = new Date().toISOString()
  const actualAccountStatus = isPoConvertedStage
    ? 'Won'
    : (isRejectedStage
        ? 'Lost'
        : (sanitizedPayload.actualAccountStatus || existingLead?.actualAccountStatus || existingLead?.formData?.actualAccountStatus || null))
  const actualDealStatus = isPoConvertedStage
    ? 'Won'
    : (isRejectedStage
        ? 'Lost'
        : (sanitizedPayload.actualDealStatus || existingLead?.actualDealStatus || existingLead?.formData?.actualDealStatus || null))
  const projectStatus = isPoConvertedStage
    ? 'Won'
    : (isRejectedStage
        ? 'Lost'
        : (sanitizedPayload.projectStatus || existingLead?.projectStatus || existingLead?.formData?.projectStatus || null))
  const lostDate = isRejectedStage
    ? (sanitizedPayload.lostDate || existingLead?.lostDate || nowIso)
    : (sanitizedPayload.lostDate || existingLead?.lostDate || existingLead?.formData?.lostDate || null)
  const wonDate = isPoConvertedStage
    ? (sanitizedPayload.wonDate || existingLead?.wonDate || nowIso)
    : (sanitizedPayload.wonDate || existingLead?.wonDate || existingLead?.formData?.wonDate || null)
  const statusDate = (isPoConvertedStage || isRejectedStage)
    ? (sanitizedPayload.statusDate || nowIso)
    : (sanitizedPayload.statusDate || existingLead?.statusDate || existingLead?.formData?.statusDate || null)

  const rawCategory = String(sanitizedPayload.accountCategory || sanitizedPayload.customerCategory || existingLead?.accountCategory || existingLead?.customerCategory || '').trim().toUpperCase()
  const resolvedCategory = (rawCategory === 'LUMOS' || rawCategory === 'SWATI') ? rawCategory : 'SWATI'
  const candidateCustomerType = sanitizedPayload.customerType !== undefined
    ? sanitizedPayload.customerType
    : (existingLead?.customerType || existingLead?.formData?.customerType || '')
  const resolvedCustomerType = resolveCustomerType(candidateCustomerType)

  const normalizedPayload = applyOwnershipMetadata(actor, {
    ...sanitizedPayload,
    accountCategory: resolvedCategory,
    customerCategory: resolvedCategory,
    customerType: resolvedCustomerType,
    poValue: resolvedExplicitPoValue,
    dealValue: resolvedExplicitPoValue,
    customerName: sanitizedPayload.customerName !== undefined
      ? String(sanitizedPayload.customerName).trim()
      : (existingLead?.customerName || sanitizedPayload.accountName || ''),
    projectLocation: sanitizedPayload.projectLocation !== undefined
      ? sanitizedPayload.projectLocation
      : (existingLead?.projectLocation || existingLead?.formData?.projectLocation || ''),
    consultantName: sanitizedPayload.consultantName !== undefined
      ? sanitizedPayload.consultantName
      : (existingLead?.consultantName || existingLead?.formData?.consultantName || ''),
    pmcName: sanitizedPayload.pmcName !== undefined
      ? sanitizedPayload.pmcName
      : (existingLead?.pmcName || existingLead?.formData?.pmcName || ''),
    architectName: sanitizedPayload.architectName !== undefined
      ? sanitizedPayload.architectName
      : (existingLead?.architectName || existingLead?.formData?.architectName || ''),
    mobile: sanitizedPayload.mobile !== undefined ? sanitizedPayload.mobile : (existingLead?.mobile || ''),
    alternatePhone: sanitizedPayload.alternatePhone !== undefined
      ? sanitizedPayload.alternatePhone
      : (existingLead?.alternatePhone || existingLead?.formData?.alternatePhone || ''),
    secondaryPhone: sanitizedPayload.secondaryPhone !== undefined
      ? sanitizedPayload.secondaryPhone
      : (sanitizedPayload.secondaryPhoneNumber !== undefined ? sanitizedPayload.secondaryPhoneNumber : (existingLead?.secondaryPhone || existingLead?.secondaryPhoneNumber || existingLead?.formData?.secondaryPhone || '')),
    secondaryPhoneNumber: sanitizedPayload.secondaryPhoneNumber !== undefined
      ? sanitizedPayload.secondaryPhoneNumber
      : (sanitizedPayload.secondaryPhone !== undefined ? sanitizedPayload.secondaryPhone : (existingLead?.secondaryPhoneNumber || existingLead?.secondaryPhone || existingLead?.formData?.secondaryPhoneNumber || '')),
    email: sanitizedPayload.email ?? sanitizedPayload.contactEmail ?? sanitizedPayload.alternateEmail ?? existingLead?.email ?? existingLead?.contactEmail ?? '',
    contactEmail: sanitizedPayload.contactEmail ?? sanitizedPayload.email ?? existingLead?.contactEmail ?? existingLead?.email ?? '',
    company: sanitizedPayload.projectName !== undefined ? sanitizedPayload.projectName : (sanitizedPayload.company || existingLead?.company || ''),
    projectName: sanitizedPayload.projectName !== undefined ? sanitizedPayload.projectName : (existingLead?.projectName || ''),
    dealName: sanitizedPayload.dealName !== undefined ? sanitizedPayload.dealName : (sanitizedPayload.projectName !== undefined ? sanitizedPayload.projectName : (existingLead?.dealName || existingLead?.projectName || '')),
    status: targetStatus,
    stage: targetStage,
    panelAssemblies: resolvedPanelAssemblies,
    accountStatus: targetAccountStatus,
    accountState: targetAccountState,
    actualAccountStatus,
    actualDealStatus,
    projectStatus,
    lostDate,
    wonDate,
    statusDate,
    actualAccountStatusDate: (isPoConvertedStage || isRejectedStage) ? nowIso : (sanitizedPayload.actualAccountStatusDate || existingLead?.actualAccountStatusDate || null),
    actualDealStatusDate: (isPoConvertedStage || isRejectedStage) ? nowIso : (sanitizedPayload.actualDealStatusDate || existingLead?.actualDealStatusDate || null),
    reasonForLost: resolvedReasonForLost,
    reasonForLostOrder: resolvedReasonForLost,
    isRepeatedAccount: sanitizedPayload.isRepeatedAccount !== undefined ? Boolean(sanitizedPayload.isRepeatedAccount) : (existingLead?.isRepeatedAccount ?? false),
    assignedTo: assignedUser?.id || existingLead?.assignedTo || null,
    createdBy: existingLead?.createdBy || actor.id,
    ownerName,
    notes: sanitizedPayload.remark || sanitizedPayload.notes || existingLead?.notes || '',
    formType: sanitizedPayload.formType || existingLead?.formType || 'account',
    accountNo,
    createdByUserId: existingLead?.createdByUserId || existingLead?.createdBy || actor.id,
    createdByUserName: existingLead?.createdByUserName || actor.name || actor.username || '',
    createdUserBy: existingLead?.createdUserBy || actor.email || actor.username || '',
    ownerCode: ownerCode || existingLead?.ownerCode || actor.ownerCode || null,
    accountOwnerCode: ownerCode || existingLead?.accountOwnerCode || null,
    employeeId: sanitizedPayload.employeeId || existingLead?.employeeId || actor.ownerCode || '',
    department: sanitizedPayload.department || existingLead?.department || '',
    userEmail: sanitizedPayload.userEmail || existingLead?.userEmail || actor.email || '',
    formData: {
      ...(existingLead || {}),
      ...sanitizedPayload,
      isRepeatedAccount: sanitizedPayload.isRepeatedAccount !== undefined ? Boolean(sanitizedPayload.isRepeatedAccount) : (existingLead?.formData?.isRepeatedAccount ?? existingLead?.isRepeatedAccount ?? false),
      accountCategory: resolvedCategory,
      customerCategory: resolvedCategory,
      customerType: resolvedCustomerType,
      accountNumber: accountNo,
      accountNo,
      account_no: accountNo,
      email: sanitizedPayload.email ?? sanitizedPayload.contactEmail ?? existingLead?.email ?? existingLead?.contactEmail ?? '',
      contactEmail: sanitizedPayload.contactEmail ?? sanitizedPayload.email ?? existingLead?.contactEmail ?? existingLead?.email ?? '',
      accountOwner: ownerName,
      accountOwnerCode: ownerCode,
      assignedTo: assignedUser?.id || existingLead?.assignedTo || null,
      ownerId: assignedUser?.id || existingLead?.assignedTo || null,
      assignedUserId: assignedUser?.id || existingLead?.assignedTo || null,
      userId: existingLead?.createdBy || actor.id,
      createdByUserId: existingLead?.createdByUserId || existingLead?.createdBy || actor.id,
      createdByUserName: existingLead?.createdByUserName || actor.name || actor.username || '',
      createdUserBy: existingLead?.createdUserBy || actor.email || actor.username || '',
      ownerCode: existingLead?.ownerCode || actor.ownerCode || null,
      employeeId: sanitizedPayload.employeeId || existingLead?.employeeId || actor.ownerCode || '',
      department: sanitizedPayload.department || existingLead?.department || '',
      userEmail: sanitizedPayload.userEmail || existingLead?.userEmail || actor.email || '',
      status: targetStatus,
      stage: targetStage,
      panelAssemblies: resolvedPanelAssemblies,
      accountStatus: targetAccountStatus,
      accountState: targetAccountState,
      actualAccountStatus,
      actualDealStatus,
      projectStatus,
      lostDate,
      wonDate,
      statusDate,
      actualAccountStatusDate: (isPoConvertedStage || isRejectedStage) ? nowIso : (sanitizedPayload.actualAccountStatusDate || existingLead?.actualAccountStatusDate || null),
      actualDealStatusDate: (isPoConvertedStage || isRejectedStage) ? nowIso : (sanitizedPayload.actualDealStatusDate || existingLead?.actualDealStatusDate || null),
      projectName: sanitizedPayload.projectName !== undefined ? sanitizedPayload.projectName : (existingLead?.projectName || ''),
      dealName: sanitizedPayload.dealName !== undefined ? sanitizedPayload.dealName : (sanitizedPayload.projectName !== undefined ? sanitizedPayload.projectName : (existingLead?.dealName || existingLead?.projectName || '')),
      reasonForLost: resolvedReasonForLost,
      reasonForLostOrder: resolvedReasonForLost,
      secondaryPhone: (sanitizedPayload.secondaryPhone || sanitizedPayload.secondaryPhoneNumber || sanitizedPayload.contacts?.[0]?.secondaryPhone || sanitizedPayload.contacts?.[0]?.secondaryPhoneNumber || sanitizedPayload.formData?.secondaryPhone || sanitizedPayload.formData?.secondaryPhoneNumber || existingLead?.secondaryPhone || existingLead?.secondaryPhoneNumber || existingLead?.formData?.secondaryPhone || existingLead?.formData?.secondaryPhoneNumber || ''),
      secondaryPhoneNumber: (sanitizedPayload.secondaryPhoneNumber || sanitizedPayload.secondaryPhone || sanitizedPayload.contacts?.[0]?.secondaryPhoneNumber || sanitizedPayload.contacts?.[0]?.secondaryPhone || sanitizedPayload.formData?.secondaryPhoneNumber || sanitizedPayload.formData?.secondaryPhone || existingLead?.secondaryPhoneNumber || existingLead?.secondaryPhone || existingLead?.formData?.secondaryPhoneNumber || existingLead?.formData?.secondaryPhone || ''),
    },
  }, existingLead)

  return normalizedPayload
}

const emitLeadRealtime = async ({ action, lead, actor, assignedUserId, previousLead = null }) => {
  const socketServer = getSocketServer()
  if (!socketServer) {
    return
  }

  const recipients = [assignedUserId, isPrivilegedRole(actor.role) ? null : actor.id].filter(Boolean)
  const recordName = lead.accountName || lead.customerName || 'lead'
  const notificationMessage = createLeadNotificationMessage({
    actorName: actor.name,
    recordName,
    action,
  })

  const notificationRecipients = [assignedUserId].filter((id) => Boolean(id) && id !== actor.id)

  if (action === 'created') {
    socketServer.emitToAdmins(SOCKET_EVENTS.CREATE_LEAD, lead)
    socketServer.emitToAdmins(SOCKET_EVENTS.NEW_LEAD, { action: 'created', record: lead })
  } else {
    socketServer.emitToAdmins(SOCKET_EVENTS.UPDATE_LEAD, lead)
    socketServer.emitToAdmins(SOCKET_EVENTS.LEAD_UPDATED, { action: 'updated', record: lead, previousRecord: previousLead })
    socketServer.emitToAdmins(SOCKET_EVENTS.FORM_UPDATED, lead)
  }

  socketServer.emitToAdmins(SOCKET_EVENTS.DASHBOARD_UPDATE, {
    entityType: 'lead',
    action,
    recordId: lead.id,
    record: lead,
    companyId: actor.companyId,
  })

  if (assignedUserId) {
    if (action === 'created') {
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.CREATE_LEAD, lead)
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.NEW_LEAD, { action: 'created', record: lead })
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.LEAD_ASSIGNED, lead)
    } else {
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.UPDATE_LEAD, lead)
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.LEAD_UPDATED, { action: 'updated', record: lead, previousRecord: previousLead })
      socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.FORM_UPDATED, lead)
    }

    socketServer.emitToUser(assignedUserId, SOCKET_EVENTS.DASHBOARD_UPDATE, {
      entityType: 'lead',
      action,
      recordId: lead.id,
      record: lead,
      companyId: actor.companyId,
    })
  }

  if (notificationRecipients.length > 0) {
    const notifications = await notifyUsers({
      senderId: actor.id,
      receiverIds: notificationRecipients,
      message: notificationMessage,
      companyId: actor.companyId,
      notificationType: `account_${action}`,
      entityType: 'account',
      entityId: lead.id,
    })

    notifications.forEach((notification) => {
      socketServer.emitToUser(notification.receiverId, SOCKET_EVENTS.PRIVATE_NOTIFICATION, notification)
      socketServer.emitToUser(notification.receiverId, SOCKET_EVENTS.NOTIFICATION, notification)
    })
  }

  if (!isPrivilegedRole(actor.role)) {
    const adminUsers = await userRepository.listAllUsers(actor.companyId)
    const adminIds = adminUsers.filter((entry) => isPrivilegedRole(entry.role)).map((entry) => entry.id)
    const notifications = await notifyUsers({
      senderId: actor.id,
      receiverIds: adminIds,
      message: notificationMessage,
      companyId: actor.companyId,
      notificationType: `account_${action}`,
      entityType: 'account',
      entityId: lead.id,
    })

    notifications.forEach((notification) => {
      socketServer.emitToUser(notification.receiverId, SOCKET_EVENTS.PRIVATE_NOTIFICATION, notification)
      socketServer.emitToUser(notification.receiverId, SOCKET_EVENTS.NOTIFICATION, notification)
    })
  }

  socketServer.pushActivity(`lead-${action}`, actor, {
    leadId: lead.id,
    assignedUserId,
    recipients,
  })
}

const augmentLeadsWithOwnerCode = async (leads) => {
  if (!Array.isArray(leads)) return leads

  return leads.map((lead) => {
    const ownerCode = lead.ownerCode || null

    if (ownerCode) {
      return {
        ...lead,
        accountNumber: ownerCode,
        accountNo: ownerCode,
      }
    }

    return lead
  })
}

const enrichReassignedLeadsWithQuotationOwner = async (leads) => {
  if (!Array.isArray(leads) || leads.length === 0) return leads

  const reassignedLeadsWithQuote = leads.filter((lead) => {
    if (!lead) return false
    const isReassigned = Boolean(
      lead.lastReassignedAt ||
      lead.reassignedBy ||
      lead.reassignedByUserId ||
      lead.reassignedByUserName ||
      (Array.isArray(lead.reassignedByUserIds) && lead.reassignedByUserIds.length > 0) ||
      (Array.isArray(lead.ownershipHistory) && lead.ownershipHistory.length > 0) ||
      lead.formData?.lastReassignedAt ||
      lead.formData?.reassignedBy ||
      (Array.isArray(lead.formData?.ownershipHistory) && lead.formData.ownershipHistory.length > 0)
    )
    if (!isReassigned) return false

    const quoteNo = String(
      lead.quotationNumber ||
      lead.quoteNumber ||
      lead.latestQuotationNumber ||
      lead.formData?.quotationNumber ||
      lead.formData?.['Quotation No'] ||
      lead.formData?.['Quotation No.'] ||
      ''
    ).trim()
    return Boolean(quoteNo)
  })

  if (reassignedLeadsWithQuote.length === 0) return leads

  try {
    const { getMongoModel } = require('../models/mongoModels')
    const QuotationModel = getMongoModel('quotations')
    if (!QuotationModel) return leads

    const quoteNumbers = Array.from(new Set(reassignedLeadsWithQuote.map((lead) => (
      String(
        lead.quotationNumber ||
        lead.quoteNumber ||
        lead.latestQuotationNumber ||
        lead.formData?.quotationNumber ||
        lead.formData?.['Quotation No'] ||
        lead.formData?.['Quotation No.'] ||
        ''
      ).trim()
    )).filter(Boolean)))

    if (quoteNumbers.length === 0) return leads

    const quotes = await QuotationModel.find(
      {
        $or: [
          { quoteNumber: { $in: quoteNumbers } },
          { quotationNumber: { $in: quoteNumbers } },
          { 'data.quoteNumber': { $in: quoteNumbers } },
          { 'data.quotationNumber': { $in: quoteNumbers } },
        ],
      },
      {
        quoteNumber: 1,
        quotationNumber: 1,
        'data.quoteNumber': 1,
        'data.quotationNumber': 1,
        quotationOwnerName: 1,
        quotationOwner: 1,
        selectedAccountOwner: 1,
        createdByName: 1,
        ownerName: 1,
        addedByName: 1,
        createdBy: 1,
        userId: 1,
        'data.quotationOwnerName': 1,
        'data.quotationOwner': 1,
        'data.selectedAccountOwner': 1,
        revisions: 1,
        'data.revisions': 1,
      }
    ).lean()

    const quoteOwnerMap = new Map()
    const unresolvedUserIds = new Set()

    for (const q of quotes) {
      const qNums = [
        q.quoteNumber,
        q.quotationNumber,
        q.data?.quoteNumber,
        q.data?.quotationNumber,
      ].filter(Boolean).map((n) => String(n).trim().toLowerCase())

      let resolvedOwner = ''
      const revisions = q.revisions || q.data?.revisions
      if (Array.isArray(revisions) && revisions.length > 0) {
        const latestRev = revisions[revisions.length - 1]
        const latestOwner = latestRev?.owner || latestRev?.createdByName || latestRev?.ownerName
        if (latestOwner && typeof latestOwner === 'string' && latestOwner.trim() && latestOwner.trim() !== '-' && latestOwner.trim().toLowerCase() !== 'null' && latestOwner.trim().toLowerCase() !== 'undefined') {
          resolvedOwner = latestOwner.trim()
        }
      }

      if (!resolvedOwner) {
        const rawOwner = (
          q.selectedAccountOwner ||
          q.data?.selectedAccountOwner ||
          q.quotationOwnerName ||
          q.quotationOwner ||
          q.createdByName ||
          q.ownerName ||
          q.addedByName ||
          q.data?.quotationOwnerName ||
          q.data?.quotationOwner ||
          ''
        )
        if (rawOwner && typeof rawOwner === 'string' && rawOwner.trim() && rawOwner.trim() !== '-' && rawOwner.trim().toLowerCase() !== 'null' && rawOwner.trim().toLowerCase() !== 'undefined') {
          resolvedOwner = rawOwner.trim()
        }
      }

      const uid = String(q.userId || q.createdBy || q.data?.userId || q.data?.createdBy || '').trim()
      for (const num of qNums) {
        if (!quoteOwnerMap.has(num)) {
          quoteOwnerMap.set(num, { ownerName: resolvedOwner, userId: uid })
          if (!resolvedOwner && uid) {
            unresolvedUserIds.add(uid)
          }
        }
      }
    }

    if (unresolvedUserIds.size > 0) {
      const UserModel = getMongoModel('users')
      if (UserModel) {
        const idList = Array.from(unresolvedUserIds)
        const numericIds = idList.map(Number).filter((n) => !isNaN(n))
        const userDocs = await UserModel.find(
          {
            $or: [
              { _id: { $in: idList } },
              { id: { $in: idList } },
              ...(numericIds.length > 0 ? [{ legacyId: { $in: numericIds } }] : []),
            ],
          },
          { name: 1, username: 1, email: 1, id: 1, legacyId: 1 }
        ).lean()

        const userMap = new Map()
        for (const u of userDocs) {
          const uName = String(u.name || u.username || u.email || '').trim()
          if (uName) {
            if (u._id) userMap.set(String(u._id), uName)
            if (u.id) userMap.set(String(u.id), uName)
            if (u.legacyId !== undefined) userMap.set(String(u.legacyId), uName)
          }
        }

        for (const [, entry] of quoteOwnerMap.entries()) {
          if (!entry.ownerName && entry.userId && userMap.has(entry.userId)) {
            entry.ownerName = userMap.get(entry.userId)
          }
        }
      }
    }

    return leads.map((lead) => {
      if (!lead) return lead
      const isReassigned = Boolean(
        lead.lastReassignedAt ||
        lead.reassignedBy ||
        lead.reassignedByUserId ||
        lead.reassignedByUserName ||
        (Array.isArray(lead.reassignedByUserIds) && lead.reassignedByUserIds.length > 0) ||
        (Array.isArray(lead.ownershipHistory) && lead.ownershipHistory.length > 0) ||
        lead.formData?.lastReassignedAt ||
        lead.formData?.reassignedBy ||
        (Array.isArray(lead.formData?.ownershipHistory) && lead.formData.ownershipHistory.length > 0)
      )
      if (!isReassigned) return lead

      const quoteNo = String(
        lead.quotationNumber ||
        lead.quoteNumber ||
        lead.latestQuotationNumber ||
        lead.formData?.quotationNumber ||
        lead.formData?.['Quotation No'] ||
        lead.formData?.['Quotation No.'] ||
        ''
      ).trim().toLowerCase()

      if (!quoteNo) return lead

      const resolved = quoteOwnerMap.get(quoteNo)
      if (resolved?.ownerName) {
        return {
          ...lead,
          quotationOwnerName: resolved.ownerName,
          formData: {
            ...(lead.formData || {}),
            quotationOwnerName: resolved.ownerName,
          },
        }
      }

      return lead
    })
  } catch (err) {
    console.error('Error enriching reassigned leads with quotation owner:', err)
    return leads
  }
}

const augmentLeadWithOwnerCode = async (lead) => {
  if (!lead) return lead
  const augmented = await augmentLeadsWithOwnerCode([lead])
  const enriched = await enrichReassignedLeadsWithQuotationOwner(augmented)
  return enriched[0]
}

const listLeads = async (actor, query = {}) => {
  let leads = []
  const isMyAccountsOnly = query.myAccounts === 'true' || query.myAccounts === true || query.scope === 'mine'
  if ((isMyAccountsOnly || !isPrivilegedRole(actor.role)) && leadRepository.listCreatedLeadsForActor) {
    leads = await leadRepository.listCreatedLeadsForActor(actor, query)
  } else {
    const scope = await resolveAccountScope(actor)
    if (leadRepository.listLeadsForActor) {
      leads = await leadRepository.listLeadsForActor(scope.actor, {
        ...scope.queryOptions,
        filters: query,
        page: query.page,
        limit: query.limit,
        stage: query.stage,
        search: query.search || query.query,
      })
    } else {
      leads = isPrivilegedRole(actor.role)
        ? await leadRepository.listAllLeads()
        : await leadRepository.listAssignedLeads(actor.id)
    }
  }

  if (leads && typeof leads === 'object' && Array.isArray(leads.records)) {
    const augmented = await augmentLeadsWithOwnerCode(leads.records)
    const enriched = await enrichReassignedLeadsWithQuotationOwner(augmented)
    return {
      ...leads,
      records: enriched,
    }
  }

  const augmented = await augmentLeadsWithOwnerCode(leads)
  return enrichReassignedLeadsWithQuotationOwner(augmented)
}


const getLeadById = async (actor, leadId, { includeGroupScope = true } = {}) => {
  const normalizedLeadId = normalizeLeadId(leadId)
  const scope = await resolveAccountScope(actor, { includeGroupScope })
  const lead = leadRepository.findLeadByIdForActor
    ? await leadRepository.findLeadByIdForActor(normalizedLeadId, scope.actor, scope.queryOptions)
    : await leadRepository.findLeadById(normalizedLeadId)

  if (!lead) {
    throw new AppError('Lead not found.', 404)
  }

  assertRecordAccess(scope.actor, lead, 'lead')
  if (!isLeadCreatedByActor(lead, actor)) {
    throw new AppError('You do not have permission to access this lead.', 403)
  }

  return augmentLeadWithOwnerCode(lead)
}

const createLead = async (actor, payload) => {
  const leadPayload = await buildLeadPayload(payload, actor)
  const lead = await leadRepository.createLead(leadPayload)
  await emitLeadRealtime({
    action: 'created',
    lead,
    actor,
    assignedUserId: lead.assignedUserId || lead.ownerUserId || lead.ownerId || lead.assignedTo,
  })

  return augmentLeadWithOwnerCode(lead)
}

const deleteLead = async (actor, leadId) => {
  const userRepository = require('../repositories/userRepository')
  const allUsers = userRepository.listAllUsers ? await userRepository.listAllUsers() : []
  const targetKeywords = ['keval', 'parth', 'rushabh', 'samir']
  const authorizedEmails = new Set(
    (Array.isArray(allUsers) ? allUsers : [])
      .filter((u) => {
        const uName = String(u?.name || u?.username || '').trim().toLowerCase()
        const uEmail = String(u?.email || '').trim().toLowerCase()
        return targetKeywords.some((k) => uName.includes(k) || uEmail.includes(k))
      })
      .map((u) => String(u?.email || '').trim().toLowerCase())
      .filter(Boolean)
  )

  const actorEmail = String(actor?.email || '').trim().toLowerCase()
  const actorName = String(actor?.name || actor?.username || '').trim().toLowerCase()
  const isAuthorized = (actorEmail && authorizedEmails.has(actorEmail)) || targetKeywords.some((k) => actorName.includes(k) || actorEmail.includes(k))

  if (!isAuthorized) {
    throw new AppError('Only authorized users can allow to delete accounts.', 403)
  }

  const existingLead = await getLeadById(actor, leadId, { includeGroupScope: false })
  const removed = await leadRepository.deleteLead(normalizeLeadId(leadId))

  if (!removed) {
    throw new AppError('Lead not found.', 404)
  }

  const socketServer = getSocketServer()
  if (socketServer) {
    socketServer.emitToAdmins(SOCKET_EVENTS.LEAD_UPDATED, {
      action: 'deleted',
      record: existingLead,
      previousRecord: existingLead,
    })
    socketServer.emitToAdmins(SOCKET_EVENTS.DASHBOARD_UPDATE, {
      entityType: 'lead',
      action: 'deleted',
      recordId: existingLead.id,
      record: existingLead,
      companyId: actor.companyId,
    })
    if (existingLead.assignedTo) {
      socketServer.emitToUser(existingLead.assignedTo, SOCKET_EVENTS.LEAD_UPDATED, {
        action: 'deleted',
        record: existingLead,
        previousRecord: existingLead,
      })
    }
    socketServer.pushActivity('lead-deleted', actor, {
      leadId: existingLead.id,
      assignedUserId: existingLead.assignedUserId || existingLead.ownerUserId || existingLead.ownerId || existingLead.assignedTo,
    })
  }

  return existingLead
}

const frontendDeleteLead = async (actor, leadId) => {
  const existingLead = await getLeadById(actor, leadId, { includeGroupScope: false })
  const updatedLead = await leadRepository.frontendDeleteLead(normalizeLeadId(leadId), actor)

  if (!updatedLead) {
    throw new AppError('Lead not found.', 404)
  }

  const socketServer = getSocketServer()
  if (socketServer) {
    socketServer.emitToAdmins(SOCKET_EVENTS.LEAD_UPDATED, {
      action: 'updated',
      record: updatedLead,
      previousRecord: existingLead,
    })
    socketServer.emitToAdmins(SOCKET_EVENTS.DASHBOARD_UPDATE, {
      entityType: 'lead',
      action: 'updated',
      recordId: updatedLead.id,
      record: updatedLead,
      companyId: actor.companyId,
    })
    if (updatedLead.assignedTo) {
      socketServer.emitToUser(updatedLead.assignedTo, SOCKET_EVENTS.LEAD_UPDATED, {
        action: 'updated',
        record: updatedLead,
        previousRecord: existingLead,
      })
    }
    socketServer.pushActivity('lead-frontend-delete', actor, {
      leadId: updatedLead.id,
      assignedUserId: updatedLead.assignedUserId || updatedLead.ownerUserId || updatedLead.ownerId || updatedLead.assignedTo,
    })
  }

  return { id: existingLead.id }
}

const isHex24 = (val) => typeof val === 'string' && /^[0-9a-fA-F]{24}$/.test(val)
const buildLeadIdMatchFilters = (id) => {
  const num = Number(id)
  return [
    ...(Number.isInteger(num) ? [{ legacyId: num }, { id: num }, { id: String(num) }, { 'formData.id': num }] : [{ id: String(id) }]),
    ...(isHex24(String(id)) ? [{ _id: String(id) }] : []),
  ]
}

const updateLead = async (actor, leadId, payload) => {
  const existingLead = await getLeadById(actor, leadId, { includeGroupScope: false })

  const targetStage = payload.stage || payload.status || payload.accountStatus || payload.formData?.stage || payload.formData?.status || ''
  const isPoConversionTarget = targetStage === 'convert_to_po' || targetStage === 'po_converted' || targetStage === 'PO Converted'
  if (isPoConversionTarget) {
    const resolvedPoValue = payload.poValue || payload.formData?.poValue || existingLead.poValue || existingLead.formData?.poValue || ''
    if (!String(resolvedPoValue).trim()) {
      throw new AppError('PO Value is mandatory when converting account to PO status.', 400)
    }
  }

  // Isolated inline PO Value update: persist only poValue in MongoDB leads collection
  // without changing status/stage or touching the MongoDB deals collection.
  if (Boolean(payload?.isOnlyPoValueUpdate) && !isPoConversionTarget) {
    const rawPo = payload.poValue !== undefined ? payload.poValue : payload.dealValue
    const numericPoValue = rawPo === '' || rawPo === null || rawPo === undefined ? 0 : Number(rawPo)
    const safePoValue = Number.isFinite(numericPoValue) ? numericPoValue : 0
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')

    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            poValue: safePoValue,
            'formData.poValue': safePoValue,
            'data.poValue': safePoValue,
            updatedAt: new Date().toISOString(),
          },
        }
      )
    }

    const updatedLead = await leadRepository.findLeadById(normalizeLeadId(leadId))
    if (!updatedLead) {
      throw new AppError('Lead not found.', 404)
    }

    await emitLeadRealtime({
      action: 'updated',
      lead: updatedLead,
      actor,
      assignedUserId: updatedLead.assignedUserId || updatedLead.ownerUserId || updatedLead.ownerId || updatedLead.assignedTo,
      previousLead: existingLead,
    })

    return augmentLeadWithOwnerCode(updatedLead)
  }

  const leadPayload = await buildLeadPayload(payload, actor, existingLead)
  let updatedLead = await leadRepository.updateLead(normalizeLeadId(leadId), leadPayload)

  if (!updatedLead) {
    throw new AppError('Lead not found.', 404)
  }

  const { getMongoModel } = require('../models/mongoModels')
  const Lead = getMongoModel('leads')
  if (Lead) {
    const directSet = {}
    if (payload.customerName !== undefined) {
      directSet.customerName = String(payload.customerName).trim()
      directSet['formData.customerName'] = String(payload.customerName).trim()
    }
    if (payload.projectLocation !== undefined) {
      directSet.projectLocation = payload.projectLocation
      directSet['formData.projectLocation'] = payload.projectLocation
    }
    if (payload.consultantName !== undefined) {
      directSet.consultantName = payload.consultantName
      directSet['formData.consultantName'] = payload.consultantName
    }
    if (payload.pmcName !== undefined) {
      directSet.pmcName = payload.pmcName
      directSet['formData.pmcName'] = payload.pmcName
    }
    if (payload.description !== undefined) {
      directSet.description = payload.description
      directSet['formData.description'] = payload.description
      directSet['data.description'] = payload.description

      const User = getMongoModel('users')
      let resolvedAuthorName = payload.lastUpdatedByName || actor?.name || actor?.username || 'User'
      if (User && actor?.id) {
        const userDoc = await User.findOne({
          $or: [
            { id: actor.id },
            { legacyId: actor.id },
            { _id: actor.id },
            ...(actor.username ? [{ username: actor.username }] : []),
            ...(actor.email ? [{ email: actor.email }] : []),
          ],
          frontendDeleted: { $ne: true },
        }).lean().catch(() => null)
        if (userDoc?.name) resolvedAuthorName = userDoc.name
      }
      directSet.lastUpdatedByName = resolvedAuthorName
      directSet['data.lastUpdatedByName'] = resolvedAuthorName
      directSet['formData.lastUpdatedByName'] = resolvedAuthorName
      directSet.updatedBy = actor?.id || null
    }
    if (payload.isReviewed !== undefined) {
      directSet.isReviewed = Boolean(payload.isReviewed)
      directSet.reviewedAt = payload.reviewedAt || new Date().toISOString()
      directSet.reviewedByName = payload.reviewedByName || actor?.name || actor?.username || 'User'
      directSet['formData.isReviewed'] = Boolean(payload.isReviewed)
      directSet['formData.reviewedAt'] = directSet.reviewedAt
      directSet['formData.reviewedByName'] = directSet.reviewedByName
      directSet['data.isReviewed'] = Boolean(payload.isReviewed)
    }
    if (payload.architectName !== undefined) {
      directSet.architectName = payload.architectName
      directSet['formData.architectName'] = payload.architectName
    }

    const reassignedKeysInPayload = Object.keys(payload || {}).filter((k) => /^reassignedDate\d+$/i.test(k))
    const isAccountReassignment = Boolean(
      payload.accountOwner !== undefined ||
      payload.accountOwnerName !== undefined ||
      payload.owner !== undefined ||
      payload.assignedTo !== undefined ||
      payload.assignedUserId !== undefined ||
      payload.ownerUserId !== undefined ||
      reassignedKeysInPayload.length > 0
    )

    let targetReassignedVal = new Date().toISOString()
    let targetOwnerName = ''
    let targetOwnerId = null

    if (isAccountReassignment) {
      let maxReassignedIdx = 0
      const docKeys = [
        ...Object.keys(existingLead || {}),
        ...Object.keys(existingLead?.formData || {}),
        ...Object.keys(existingLead?.data || {}),
        ...reassignedKeysInPayload,
      ]
      for (const k of docKeys) {
        const m = k.match(/^reassignedDate(\d+)$/i)
        if (m) {
          const num = parseInt(m[1], 10)
          if (num > maxReassignedIdx) maxReassignedIdx = num
        }
      }
      const targetReassignedKey = reassignedKeysInPayload[0] || `reassignedDate${maxReassignedIdx + 1}`
      targetReassignedVal = payload[targetReassignedKey] || targetReassignedVal
      targetOwnerName = payload.accountOwner || payload.accountOwnerName || payload.ownerName || payload.owner || ''
      targetOwnerId = payload.assignedTo || payload.assignedUserId || payload.ownerUserId || payload.ownerId || null

      directSet.reassignedDate = targetReassignedVal
      directSet.reassignDate = targetReassignedVal
      directSet[targetReassignedKey] = targetReassignedVal
      directSet['formData.reassignedDate'] = targetReassignedVal
      directSet['formData.reassignDate'] = targetReassignedVal
      directSet[`formData.${targetReassignedKey}`] = targetReassignedVal
      directSet.lastReassignedAt = targetReassignedVal
      directSet['formData.lastReassignedAt'] = targetReassignedVal

      if (targetOwnerName) {
        directSet.accountOwner = targetOwnerName
        directSet.accountOwnerName = targetOwnerName
        directSet.accountOwnerDisplay = targetOwnerName
        directSet.ownerName = targetOwnerName
        directSet.owner = targetOwnerName
        directSet.assignedUserName = targetOwnerName
        directSet['formData.accountOwner'] = targetOwnerName
        directSet['formData.accountOwnerName'] = targetOwnerName
        directSet['formData.ownerName'] = targetOwnerName
      }
      if (targetOwnerId) {
        directSet.assignedTo = targetOwnerId
        directSet.assignedUserId = targetOwnerId
        directSet.ownerUserId = targetOwnerId
        directSet.ownerId = targetOwnerId
        directSet['formData.assignedTo'] = targetOwnerId
        directSet['formData.assignedUserId'] = targetOwnerId
        directSet['formData.ownerUserId'] = targetOwnerId
        directSet['formData.ownerId'] = targetOwnerId
      }
      if (payload.accountOwnerCode) {
        directSet.accountOwnerCode = payload.accountOwnerCode
        directSet['formData.accountOwnerCode'] = payload.accountOwnerCode
      }
      if (payload.ownershipHistory) {
        directSet.ownershipHistory = payload.ownershipHistory
        directSet['formData.ownershipHistory'] = payload.ownershipHistory
      }
    }

    if (Object.keys(directSet).length > 0) {
      directSet.updatedAt = new Date().toISOString()
      const targetProjectName = String(
        payload.projectName ||
        payload.dealName ||
        payload.formData?.projectName ||
        payload.formData?.dealName ||
        existingLead?.projectName ||
        existingLead?.dealName ||
        existingLead?.formData?.projectName ||
        existingLead?.formData?.dealName ||
        ''
      ).trim()
      const leadFilter = targetProjectName
        ? {
            $and: [
              { $or: buildLeadIdMatchFilters(leadId) },
              {
                $or: [
                  { projectName: targetProjectName },
                  { dealName: targetProjectName },
                  { 'formData.projectName': targetProjectName },
                  { 'formData.dealName': targetProjectName },
                  { 'data.projectName': targetProjectName },
                  { 'data.dealName': targetProjectName },
                ],
              },
            ],
          }
        : { $or: buildLeadIdMatchFilters(leadId) }
      await Lead.updateOne(
        leadFilter,
        { $set: directSet }
      ).catch(() => {})
      const refreshed = await leadRepository.findLeadById(normalizeLeadId(leadId))
      if (refreshed) updatedLead = refreshed
    }

    const Quotation = getMongoModel('quotations')
    if (Quotation && isAccountReassignment) {
      const leadIdStr = String(leadId)
      const leadIdNum = Number(leadId)
      const accountNo = existingLead?.accountNo || existingLead?.accountNumber || updatedLead?.accountNo || updatedLead?.accountNumber || ''
      
      // Account-level matching filter
      const accountMatchConditions = [
        ...(leadIdStr ? [{ selectedAccountId: leadIdStr }, { 'data.selectedAccountId': leadIdStr }, { customerId: leadIdStr }, { 'data.customerId': leadIdStr }, { accountId: leadIdStr }] : []),
        ...(Number.isInteger(leadIdNum) ? [{ selectedAccountId: leadIdNum }, { 'data.selectedAccountId': leadIdNum }, { customerId: leadIdNum }, { 'data.customerId': leadIdNum }] : []),
        ...(accountNo ? [{ clientAccountNumber: accountNo }, { 'data.clientAccountNumber': accountNo }, { accountNumber: accountNo }] : []),
      ]

      // Strict isolation: Account-level quotes ONLY; do NOT touch deal quotes
      const isolationConditions = [
        { quotationContext: 'account' },
        { 'data.quotationContext': 'account' },
        {
          $and: [
            { quotationContext: { $ne: 'deal' } },
            { 'data.quotationContext': { $ne: 'deal' } },
            { dealId: { $in: [null, '', 0, undefined] } },
            { 'data.dealId': { $in: [null, '', 0, undefined] } },
            { sourceDealId: { $in: [null, '', 0, undefined] } },
            { 'data.sourceDealId': { $in: [null, '', 0, undefined] } },
            { dealNumber: { $in: [null, '', undefined] } },
            { 'data.dealNumber': { $in: [null, '', undefined] } },
          ],
        },
      ]

      if (accountMatchConditions.length > 0) {
        // 1. Preserve originalOwner for R0 history on account quotes
        const uninitializedQuotes = await Quotation.find({
          $and: [
            { $or: accountMatchConditions },
            { $or: isolationConditions },
            { $or: [{ originalOwner: { $exists: false } }, { originalOwner: null }, { originalOwner: '' }] },
          ],
        }).lean().catch(() => [])
        if (Array.isArray(uninitializedQuotes) && uninitializedQuotes.length > 0) {
          for (const q of uninitializedQuotes) {
            const prevOwner = q.originalOwner || q.createdByName || q.selectedAccountOwner || q.quotationOwner || 'Keval V Shah'
            await Quotation.updateOne(
              { _id: q._id },
              { $set: { originalOwner: prevOwner, 'data.originalOwner': prevOwner } }
            ).catch(() => {})
          }
        }

        // 2. Cascade updated ownership to linked account-level quotations only
        const quoteUpdateSet = {
          ...(targetOwnerName ? {
            selectedAccountOwner: targetOwnerName,
            accountOwner: targetOwnerName,
            quotationOwner: targetOwnerName,
            quotationOwnerName: targetOwnerName,
            dealOwner: targetOwnerName,
            'data.selectedAccountOwner': targetOwnerName,
            'data.accountOwner': targetOwnerName,
            'data.quotationOwner': targetOwnerName,
            'data.quotationOwnerName': targetOwnerName,
            'data.dealOwner': targetOwnerName,
          } : {}),
          ...(targetOwnerId ? {
            assignedTo: targetOwnerId,
            userId: targetOwnerId,
            'data.assignedTo': targetOwnerId,
            'data.userId': targetOwnerId,
          } : {}),
          updatedAt: targetReassignedVal,
          'data.updatedAt': targetReassignedVal,
        }
        await Quotation.updateMany({ $and: [{ $or: accountMatchConditions }, { $or: isolationConditions }] }, { $set: quoteUpdateSet }).catch(() => {})
      }
    }
  }

  if (payload.email !== undefined || payload.contactEmail !== undefined) {
    const nextEmail = String(payload.email ?? payload.contactEmail ?? '').trim()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            email: nextEmail,
            contactEmail: nextEmail,
            'formData.email': nextEmail,
            'formData.contactEmail': nextEmail,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateMany(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            email: nextEmail,
            contactEmail: nextEmail,
            'data.email': nextEmail,
            'data.contactEmail': nextEmail,
            'formData.email': nextEmail,
            'formData.contactEmail': nextEmail,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  if (payload.secondaryPhoneNumber !== undefined || payload.secondaryPhone !== undefined) {
    const nextSecondary = String(payload.secondaryPhoneNumber !== undefined ? payload.secondaryPhoneNumber : payload.secondaryPhone).trim()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            secondaryPhoneNumber: nextSecondary,
            secondaryPhone: nextSecondary,
            'formData.secondaryPhoneNumber': nextSecondary,
            'formData.secondaryPhone': nextSecondary,
            'data.secondaryPhoneNumber': nextSecondary,
            'data.secondaryPhone': nextSecondary,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateMany(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            secondaryPhoneNumber: nextSecondary,
            secondaryPhone: nextSecondary,
            'data.secondaryPhoneNumber': nextSecondary,
            'data.secondaryPhone': nextSecondary,
            'formData.secondaryPhoneNumber': nextSecondary,
            'formData.secondaryPhone': nextSecondary,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  if (payload.alternatePhone !== undefined) {
    const nextAlternate = String(payload.alternatePhone).trim()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            alternatePhone: nextAlternate,
            'formData.alternatePhone': nextAlternate,
            'data.alternatePhone': nextAlternate,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateMany(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            alternatePhone: nextAlternate,
            'data.alternatePhone': nextAlternate,
            'formData.alternatePhone': nextAlternate,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  if (payload.accountDate !== undefined) {
    const nextAccountDate = String(payload.accountDate || '').trim()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            accountDate: nextAccountDate,
            'formData.accountDate': nextAccountDate,
            'data.accountDate': nextAccountDate,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateMany(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            accountDate: nextAccountDate,
            'data.accountDate': nextAccountDate,
            'formData.accountDate': nextAccountDate,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  if (payload.projectName !== undefined || payload.dealName !== undefined) {
    const nextProjectName = payload.projectName !== undefined ? payload.projectName : payload.dealName
    const { getMongoModel } = require('../models/mongoModels')
    const Deal = getMongoModel('deals')
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateMany(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            projectName: nextProjectName,
            dealName: nextProjectName,
            'data.projectName': nextProjectName,
            'data.dealName': nextProjectName,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  // Status label dictionary for all supported stages
  const KNOWN_STATUS_LABELS = {
    new: 'New',
    priority_1: 'Priority 1',
    priority_2: 'Priority 2',
    follow_up: 'Follow-Up',
    technical_offer: 'Technical Offer',
    commercial_offer: 'Commercial Offer',
    quotation_sent: 'Quotation Sent',
    quote_revision: 'Quotation Revision',
    order_received: 'Order Received',
    not_quoted: 'Not Quoted',
    convert_to_po: 'Convert To PO',
    rejected: 'Rejected',
  }
  const normalizedTargetStage = String(targetStage || '').trim().toLowerCase()
  const resolvedStatusLabel = KNOWN_STATUS_LABELS[normalizedTargetStage] || (targetStage ? String(targetStage).replace(/_/g, ' ') : '')

  // Multi-collection status sync for remaining statuses (excluding convert_to_po and quotation_sent which have dedicated handlers)
  if (!payload.preserveStatus && !payload.isOnlyPoValueUpdate && normalizedTargetStage && normalizedTargetStage !== 'convert_to_po' && normalizedTargetStage !== 'quotation_sent') {
    const { getMongoModel } = require('../models/mongoModels')
    const LeadModel = getMongoModel('leads')
    const DealModel = getMongoModel('deals')

    const targetProjectName = String(
      payload.projectName ||
      payload.dealName ||
      payload.formData?.projectName ||
      payload.formData?.dealName ||
      existingLead?.projectName ||
      existingLead?.dealName ||
      existingLead?.formData?.projectName ||
      existingLead?.formData?.dealName ||
      ''
    ).trim()

    const projectNameMatchFilter = targetProjectName
      ? {
          $or: [
            { projectName: targetProjectName },
            { dealName: targetProjectName },
            { 'formData.projectName': targetProjectName },
            { 'formData.dealName': targetProjectName },
            { 'data.projectName': targetProjectName },
            { 'data.dealName': targetProjectName },
          ],
        }
      : null

    if (LeadModel) {
      const leadFilter = projectNameMatchFilter
        ? { $and: [{ $or: buildLeadIdMatchFilters(leadId) }, projectNameMatchFilter] }
        : { $or: buildLeadIdMatchFilters(leadId) }

      await LeadModel.updateOne(
        leadFilter,
        {
          $set: {
            stage: normalizedTargetStage,
            status: normalizedTargetStage,
            accountStatus: resolvedStatusLabel || normalizedTargetStage,
            accountState: resolvedStatusLabel || normalizedTargetStage,
            'formData.stage': normalizedTargetStage,
            'formData.status': normalizedTargetStage,
            'formData.accountStatus': resolvedStatusLabel || normalizedTargetStage,
            'data.stage': normalizedTargetStage,
            'data.status': normalizedTargetStage,
            'data.accountStatus': resolvedStatusLabel || normalizedTargetStage,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }

    // Conditional Deal Sync: Only sync to deals if matching deal already exists
    if (DealModel && targetProjectName) {
      const dealFilter = {
        $and: [
          { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
          projectNameMatchFilter,
        ],
      }
      const matchingDealCount = await DealModel.countDocuments(dealFilter).catch(() => 0)

      if (matchingDealCount > 0) {
        await DealModel.updateOne(
          dealFilter,
          {
            $set: {
              stage: normalizedTargetStage,
              status: normalizedTargetStage,
              dealStage: normalizedTargetStage,
              accountStatus: resolvedStatusLabel || normalizedTargetStage,
              'formData.stage': normalizedTargetStage,
              'formData.status': normalizedTargetStage,
              'formData.dealStage': normalizedTargetStage,
              'formData.accountStatus': resolvedStatusLabel || normalizedTargetStage,
              'data.stage': normalizedTargetStage,
              'data.status': normalizedTargetStage,
              'data.dealStage': normalizedTargetStage,
              'data.accountStatus': resolvedStatusLabel || normalizedTargetStage,
              updatedAt: new Date().toISOString(),
            },
          }
        ).catch(() => {})
      }
    }
  }

  const isQuotationSentTarget = targetStage === 'quotation_sent' || payload.stage === 'quotation_sent' || payload.status === 'quotation_sent' || payload.accountStatus === 'Quotation Sent' || payload.accountStatus === 'quotation_sent'
  if (isQuotationSentTarget) {
    const { getMongoModel } = require('../models/mongoModels')
    const Deal = getMongoModel('deals')
    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateOne(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            stage: 'quotation_sent',
            status: 'quotation_sent',
            dealStage: 'quotation_sent',
            accountStatus: 'Quotation Sent',
            accountState: 'Quotation Sent',
            'formData.status': 'quotation_sent',
            'formData.stage': 'quotation_sent',
            'formData.dealStage': 'quotation_sent',
            'formData.accountStatus': 'Quotation Sent',
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }
  }

  if ((payload.poValue !== undefined || payload.dealValue !== undefined) && !isPoConversionTarget) {
    const rawPo = payload.poValue !== undefined ? payload.poValue : payload.dealValue
    const numericPoValue = rawPo === '' || rawPo === null ? 0 : Number(rawPo)
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')

    if (Lead) {
      await Lead.updateOne(
        { $or: buildLeadIdMatchFilters(leadId) },
        {
          $set: {
            poValue: numericPoValue,
            dealValue: numericPoValue,
            'formData.poValue': numericPoValue,
            'formData.dealValue': numericPoValue,
            'data.poValue': numericPoValue,
            'data.dealValue': numericPoValue,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }

    if (Deal && !payload.skipDealSync && !payload.isOnlyPoValueUpdate) {
      await Deal.updateOne(
        { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
        {
          $set: {
            poValue: numericPoValue,
            dealValue: numericPoValue,
            'formData.poValue': numericPoValue,
            'formData.dealValue': numericPoValue,
            'data.poValue': numericPoValue,
            'data.dealValue': numericPoValue,
            updatedAt: new Date().toISOString(),
          },
        }
      ).catch(() => {})
    }

    if (updatedLead) {
      updatedLead.poValue = numericPoValue
      updatedLead.dealValue = numericPoValue
      if (updatedLead.formData) {
        updatedLead.formData.poValue = numericPoValue
        updatedLead.formData.dealValue = numericPoValue
      }
    }
  }

  if (isPoConversionTarget) {
    const nowIso = new Date().toISOString()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    const Customer = getMongoModel('customers')

    const targetProjectName = String(
      payload.projectName ||
      payload.dealName ||
      payload.formData?.projectName ||
      payload.formData?.dealName ||
      existingLead?.projectName ||
      existingLead?.dealName ||
      existingLead?.formData?.projectName ||
      existingLead?.formData?.dealName ||
      ''
    ).trim()

    const projectNameMatchFilter = targetProjectName
      ? {
          $or: [
            { projectName: targetProjectName },
            { dealName: targetProjectName },
            { 'formData.projectName': targetProjectName },
            { 'formData.dealName': targetProjectName },
            { 'data.projectName': targetProjectName },
            { 'data.dealName': targetProjectName },
          ],
        }
      : null

    const leadFilter = projectNameMatchFilter
      ? { $and: [{ $or: buildLeadIdMatchFilters(leadId) }, projectNameMatchFilter] }
      : { $or: buildLeadIdMatchFilters(leadId) }

    await Lead.updateOne(
      leadFilter,
      {
        $set: {
          status: 'convert_to_po',
          accountState: leadPayload.accountState || 'convert_to_po',
          stage: 'convert_to_po',
          accountStatus: 'convert_to_po',
          actualAccountStatus: 'Won',
          actualDealStatus: 'Won',
          projectStatus: 'Won',
          wonDate: nowIso,
          actualAccountStatusDate: nowIso,
          actualDealStatusDate: nowIso,
          statusDate: nowIso,
          poValue: leadPayload.poValue,
          dealValue: leadPayload.dealValue || leadPayload.poValue,
          statusAsPerOrderReceived: leadPayload.statusAsPerOrderReceived,
          statusAsPerQuotationGiven: leadPayload.statusAsPerQuotationGiven,
          gstin: leadPayload.gstin,
          jobNo: leadPayload.jobNo,
          updatedAt: nowIso,
          'formData.status': 'convert_to_po',
          'formData.accountState': leadPayload.accountState || 'convert_to_po',
          'formData.stage': 'convert_to_po',
          'formData.accountStatus': 'convert_to_po',
          'formData.actualAccountStatus': 'Won',
          'formData.actualDealStatus': 'Won',
          'formData.projectStatus': 'Won',
          'formData.wonDate': nowIso,
          'formData.poValue': leadPayload.poValue,
          'formData.dealValue': leadPayload.dealValue || leadPayload.poValue,
          'formData.statusAsPerOrderReceived': leadPayload.statusAsPerOrderReceived,
          'formData.statusAsPerQuotationGiven': leadPayload.statusAsPerQuotationGiven,
          'formData.gstin': leadPayload.gstin,
          'formData.jobNo': leadPayload.jobNo,
          'data.poValue': leadPayload.poValue,
          'data.dealValue': leadPayload.dealValue || leadPayload.poValue,
        },
      }
    ).catch(() => {})

    if (targetProjectName) {
      await Deal.updateOne(
        {
          $and: [
            { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
            projectNameMatchFilter,
          ],
        },
      {
        $set: {
          stage: 'convert_to_po',
          status: 'convert_to_po',
          dealStage: 'convert_to_po',
          accountStatus: 'convert_to_po',
          accountState: leadPayload.accountState || 'convert_to_po',
          actualDealStatus: 'Won',
          projectStatus: 'Won',
          wonDate: nowIso,
          actualDealStatusDate: nowIso,
          statusDate: nowIso,
          poValue: leadPayload.poValue,
          dealValue: leadPayload.dealValue || leadPayload.poValue,
          statusAsPerOrderReceived: leadPayload.statusAsPerOrderReceived,
          statusAsPerQuotationGiven: leadPayload.statusAsPerQuotationGiven,
          gstin: leadPayload.gstin,
          jobNo: leadPayload.jobNo,
          updatedAt: nowIso,
          'data.stage': 'convert_to_po',
          'data.status': 'convert_to_po',
          'data.dealStage': 'convert_to_po',
          'data.accountStatus': 'convert_to_po',
          'data.accountState': leadPayload.accountState || 'convert_to_po',
          'data.actualDealStatus': 'Won',
          'data.projectStatus': 'Won',
          'data.wonDate': nowIso,
          'data.poValue': leadPayload.poValue,
          'data.dealValue': leadPayload.dealValue || leadPayload.poValue,
          'formData.stage': 'convert_to_po',
          'formData.status': 'convert_to_po',
          'formData.dealStage': 'convert_to_po',
          'formData.accountStatus': 'convert_to_po',
          'formData.accountState': leadPayload.accountState || 'convert_to_po',
          'formData.actualDealStatus': 'Won',
          'formData.projectStatus': 'Won',
          'formData.wonDate': nowIso,
          'formData.poValue': leadPayload.poValue,
          'formData.dealValue': leadPayload.dealValue || leadPayload.poValue,
        },
      }
    ).catch(() => {})
    }

    await Customer.updateMany(
      { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }] },
      {
        $set: {
          customerStatus: 'convert_to_po',
          status: 'convert_to_po',
          accountState: leadPayload.accountState || 'convert_to_po',
          actualAccountStatus: 'Won',
          projectStatus: 'Won',
          wonDate: nowIso,
          poValue: leadPayload.poValue,
          gstin: leadPayload.gstin,
          jobNo: leadPayload.jobNo,
          updatedAt: nowIso,
          'data.customerStatus': 'convert_to_po',
          'data.status': 'convert_to_po',
          'data.actualAccountStatus': 'Won',
          'data.projectStatus': 'Won',
          'data.poValue': leadPayload.poValue,
          'data.gstin': leadPayload.gstin,
          'data.jobNo': leadPayload.jobNo,
        },
      }
    ).catch(() => {})
  }

  const isRejectedTarget = targetStage === 'rejected' || payload.stage === 'rejected' || payload.status === 'rejected' || payload.accountStatus === 'Rejected' || payload.accountStatus === 'rejected' || Boolean(payload.reasonForLost) || Boolean(payload.reasonForLostOrder)
  if (isRejectedTarget) {
    const nowIso = new Date().toISOString()
    const { getMongoModel } = require('../models/mongoModels')
    const Lead = getMongoModel('leads')
    const Deal = getMongoModel('deals')
    const Customer = getMongoModel('customers')
    const reasonValue = payload.reasonForLost || payload.reasonForLostOrder || leadPayload.reasonForLost || ''
    
    await Lead.updateOne(
      { $or: buildLeadIdMatchFilters(leadId) },
      {
        $set: {
          stage: 'rejected',
          status: 'rejected',
          accountStatus: 'Rejected',
          accountState: 'rejected',
          actualAccountStatus: 'Lost',
          actualDealStatus: 'Lost',
          projectStatus: 'Lost',
          lostDate: nowIso,
          actualAccountStatusDate: nowIso,
          actualDealStatusDate: nowIso,
          statusDate: nowIso,
          reasonForLost: reasonValue,
          reasonForLostOrder: reasonValue,
          'formData.stage': 'rejected',
          'formData.status': 'rejected',
          'formData.accountStatus': 'Rejected',
          'formData.accountState': 'rejected',
          'formData.actualAccountStatus': 'Lost',
          'formData.actualDealStatus': 'Lost',
          'formData.projectStatus': 'Lost',
          'formData.lostDate': nowIso,
          'formData.reasonForLost': reasonValue,
          'formData.reasonForLostOrder': reasonValue,
          updatedAt: nowIso,
        },
      }
    ).catch(() => {})

    await Deal.updateOne(
      { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }], frontendDeleted: { $ne: true } },
      {
        $set: {
          stage: 'rejected',
          status: 'rejected',
          actualDealStatus: 'Lost',
          projectStatus: 'Lost',
          lostDate: nowIso,
          actualDealStatusDate: nowIso,
          statusDate: nowIso,
          reasonForLost: reasonValue,
          reasonForLostOrder: reasonValue,
          updatedAt: nowIso,
          'data.stage': 'rejected',
          'data.status': 'rejected',
          'data.actualDealStatus': 'Lost',
          'data.projectStatus': 'Lost',
          'data.lostDate': nowIso,
          'data.reasonForLost': reasonValue,
          'data.reasonForLostOrder': reasonValue,
          'formData.stage': 'rejected',
          'formData.status': 'rejected',
          'formData.actualDealStatus': 'Lost',
          'formData.projectStatus': 'Lost',
          'formData.lostDate': nowIso,
          'formData.reasonForLost': reasonValue,
          'formData.reasonForLostOrder': reasonValue,
        },
      }
    ).catch(() => {})

    await Customer.updateMany(
      { $or: [{ accountId: normalizeLeadId(leadId) }, { accountId: String(leadId) }] },
      {
        $set: {
          customerStatus: 'rejected',
          status: 'rejected',
          accountState: 'rejected',
          actualAccountStatus: 'Lost',
          projectStatus: 'Lost',
          lostDate: nowIso,
          reasonForLost: reasonValue,
          reasonForLostOrder: reasonValue,
          updatedAt: nowIso,
          'data.customerStatus': 'rejected',
          'data.status': 'rejected',
          'data.actualAccountStatus': 'Lost',
          'data.projectStatus': 'Lost',
          'data.reasonForLost': reasonValue,
          'formData.reasonForLost': reasonValue,
          'formData.reasonForLostOrder': reasonValue,
        },
      }
    ).catch(() => {})
  }

  // Create re-assignment To-Do task if owner has changed
  const newOwner = payload.assignedTo || payload.ownerId || payload.assignedUserId || payload.accountOwner
  if (newOwner && String(newOwner) !== String(existingLead.assignedTo)) {
    try {
      const { getMongoModel } = require('../models/mongoModels')
      const Task = getMongoModel('tasks')
      const newTaskId = `task-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      await Task.create({
        id: newTaskId,
        title: `Account Reassigned: ${updatedLead.accountName || updatedLead.name || updatedLead.companyName || 'Account'}`,
        description: `Account has been reassigned to you.`,
        status: 'pending',
        activityType: 're-assign-account',
        assignedTo: newOwner,
        ownerUserId: newOwner,
        createdBy: actor.id,
        createdAt: new Date().toISOString(),
        dueDate: new Date().toISOString(),
        accountName: updatedLead.accountName || updatedLead.name,
        accountId: updatedLead.id,
      })
    } catch (err) {
      console.error('Failed to create reassignment task:', err)
    }
  }

  const skipAutoConvert = Boolean(payload.skipAutoConvert || payload.isSaveSettings || payload.preserveStatus)
  const hasDealDetails = Boolean(payload.dealName || payload.dealValue || payload.dealDescription || payload.expectedClosureDate || payload.dealOwner)
  const isConvertToPoPayload = payload.status === 'convert_to_po' || payload.stage === 'convert_to_po' || payload.accountState === 'convert_to_po' || payload.accountStatus === 'PO Converted' || updatedLead.status === 'convert_to_po' || updatedLead.stage === 'convert_to_po' || updatedLead.accountStatus === 'PO Converted'
  const isStatusConverted = payload.status === 'converted' || payload.stage === 'converted' || payload.accountState === 'converted' || payload.status === 'staged' || payload.stage === 'staged' || payload.accountState === 'staged' || isConvertToPoPayload || Boolean(payload.poValue)
  
  if ((!skipAutoConvert && (hasDealDetails || isStatusConverted)) || updatedLead.isConverted) {
    const { getMongoModel } = require('../models/mongoModels')
    const Deal = getMongoModel('deals')
    const Customer = getMongoModel('customers')
    const existingDeal = await Deal.findOne({ accountId: normalizeLeadId(leadId), frontendDeleted: { $ne: true } }).lean()
    
    if (existingDeal) {
      const targetDealId = existingDeal.legacyId || existingDeal.id || existingDeal._id
      if (!isConvertToPoPayload || hasDealDetails) {
        const dealPayload = buildDealPayloadFromAccount(updatedLead, actor)
        await dealService.update(actor, targetDealId, dealPayload).catch((err) => console.warn('Deal update sync warning:', err.message))
      }
      
      const convertedAt = new Date().toISOString()
      const targetState = skipAutoConvert
        ? (updatedLead.status || updatedLead.stage || updatedLead.accountState || existingDeal.status || existingDeal.stage || 'new')
        : (isConvertToPoPayload ? 'convert_to_po' : ((updatedLead.stage === 'rejected' || updatedLead.status === 'rejected' || updatedLead.accountStatus === 'Rejected') ? 'rejected' : (updatedLead.status || updatedLead.stage || 'convert_to_po')))
      await leadRepository.updateLead(normalizeLeadId(leadId), {
        isConverted: true,
        convertedAt,
        convertedBy: actor.id,
        accountId: leadId,
        dealId: targetDealId,
        status: targetState,
        stage: targetState,
        accountState: targetState,
        formData: {
          ...(updatedLead.formData || {}),
          isConverted: true,
          convertedAt,
          convertedBy: actor.id,
          dealId: targetDealId,
          status: targetState,
          stage: targetState,
          accountState: targetState,
        }
      })
      updatedLead = await getLeadById(actor, leadId, { includeGroupScope: false })
    } else if (!updatedLead.isConverted && !skipAutoConvert) {
      if (isConvertToPoPayload && !hasDealDetails) {
        await leadRepository.updateLead(normalizeLeadId(leadId), {
          status: 'convert_to_po',
          stage: 'convert_to_po',
          accountState: 'convert_to_po',
          formData: {
            ...(updatedLead.formData || {}),
            status: 'convert_to_po',
            stage: 'convert_to_po',
            accountState: 'convert_to_po',
          }
        })
      } else {
        await convertLeadToDeal(actor, leadId).catch((err) => console.warn('Convert lead to deal warning:', err.message))
      }
      updatedLead = await getLeadById(actor, leadId, { includeGroupScope: false })
    }

    // Multi-collection sync for MongoDB customers collection
    const accountCustName = updatedLead.accountName || updatedLead.customerName || updatedLead.name || ''
    const existingCustomer = await Customer.findOne({
      $or: [
        { accountId: normalizeLeadId(leadId) },
        { accountId: String(leadId) },
        ...(accountCustName ? [{ customerName: accountCustName }, { name: accountCustName }] : [])
      ]
    }).lean()

    const targetCustomerStatus = (updatedLead.status === 'convert_to_po' || updatedLead.stage === 'convert_to_po' || updatedLead.accountStatus === 'PO Converted') ? 'convert_to_po' : (updatedLead.status || updatedLead.stage || 'convert_to_po')
    if (existingCustomer) {
      await Customer.updateOne(
        { _id: existingCustomer._id },
        {
          $set: {
            customerStatus: targetCustomerStatus,
            status: targetCustomerStatus,
            accountState: targetCustomerStatus,
            poValue: updatedLead.poValue || payload.poValue || 0,
            gstin: updatedLead.gstin || payload.gstin || '',
            jobNo: updatedLead.jobNo || payload.jobNo || '',
            updatedAt: new Date().toISOString(),
            'data.customerStatus': targetCustomerStatus,
            'data.status': targetCustomerStatus,
            'data.poValue': updatedLead.poValue || payload.poValue || 0,
            'data.gstin': updatedLead.gstin || payload.gstin || '',
            'data.jobNo': updatedLead.jobNo || payload.jobNo || '',
          }
        }
      ).catch((err) => console.warn('Customer update sync warning:', err.message))
    } else {
      try {
        const custLegacyId = await getNextLegacyId('customers')
        await Customer.create({
          legacyId: custLegacyId,
          name: accountCustName || 'Account Customer',
          customerName: accountCustName || 'Account Customer',
          customerNumber: `CUST-${custLegacyId < 1001 ? custLegacyId + 1000 : custLegacyId}`,
          accountId: normalizeLeadId(leadId),
          customerStatus: targetCustomerStatus,
          status: targetCustomerStatus,
          accountState: targetCustomerStatus,
          customerOwner: updatedLead.accountOwner || updatedLead.ownerName || actor.name || '',
          customerCategory: updatedLead.accountCategory || updatedLead.customerCategory || 'SWATI',
          poValue: updatedLead.poValue || payload.poValue || 0,
          gstin: updatedLead.gstin || payload.gstin || '',
          jobNo: updatedLead.jobNo || payload.jobNo || '',
          createdBy: actor.id,
          companyId: actor.companyId || 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          data: {
            accountId: normalizeLeadId(leadId),
            customerStatus: targetCustomerStatus,
            poValue: updatedLead.poValue || payload.poValue || 0,
            gstin: updatedLead.gstin || payload.gstin || '',
            jobNo: updatedLead.jobNo || payload.jobNo || '',
          }
        })
      } catch (custErr) {
        console.warn('Customer create sync warning:', custErr.message)
      }
    }
  }

  await emitLeadRealtime({
    action: 'updated',
    lead: updatedLead,
    actor,
    assignedUserId: updatedLead.assignedUserId || updatedLead.ownerUserId || updatedLead.ownerId || updatedLead.assignedTo,
    previousLead: existingLead,
  })

  return augmentLeadWithOwnerCode(updatedLead)
}

const buildDealPayloadFromAccount = (account = {}, actor = {}) => {
  const dealTitle = account.dealName || account.projectName || account.accountName || account.customerName || account.name || 'Converted Deal'
  const ownerUserId = account.ownerUserId || account.assignedTo || account.createdBy || actor.id
  const ownerName = account.accountOwner || account.ownerName || actor.name || ''
  const dealOwner = account.dealOwner || ownerName
  const accountName = account.accountName || account.name || account.customerName || ''
  const accountNumber = account.accountNumber || account.accountNo || ''
  const customerName = account.customerName || accountName
  const city = account.dealCity || account.city || account.location || account.branch || account.branchLocation || account.projectLocation || ''

  return {
    title: dealTitle,
    name: dealTitle,
    customerName,
    accountId: account.id,
    accountName,
    accountNumber,
    linkedAccountName: accountName,
    linkedAccountNumber: accountNumber,
    customerId: account.customerId || null,
    customerNumber: account.customerNumber || accountNumber,
    amount: account.dealValue || account.projectValue || account.value || account.amount || null,
    value: account.dealValue || account.projectValue || account.value || account.amount || null,
    currency: account.currency || 'INR',
    dealDate: account.dealDate || account.accountDate || account.createdAt || new Date().toISOString().split('T')[0],
    stage: (account.stage === 'convert_to_po' || account.status === 'convert_to_po' || account.accountStatus === 'PO Converted')
      ? 'convert_to_po'
      : ((account.stage === 'rejected' || account.status === 'rejected' || account.accountStatus === 'Rejected')
          ? 'rejected'
          : (account.stage || account.status || 'new')),
    status: (account.stage === 'convert_to_po' || account.status === 'convert_to_po' || account.accountStatus === 'PO Converted')
      ? 'convert_to_po'
      : ((account.stage === 'rejected' || account.status === 'rejected' || account.accountStatus === 'Rejected')
          ? 'rejected'
          : (account.status || account.stage || 'new')),
    actualDealStatus: account.actualDealStatus || ((account.stage === 'convert_to_po' || account.status === 'convert_to_po') ? 'Won' : ((account.stage === 'rejected' || account.status === 'rejected') ? 'Lost' : null)),
    projectStatus: account.projectStatus || ((account.stage === 'convert_to_po' || account.status === 'convert_to_po') ? 'Won' : ((account.stage === 'rejected' || account.status === 'rejected') ? 'Lost' : null)),
    lostDate: account.lostDate || null,
    wonDate: account.wonDate || null,
    reasonForLost: account.reasonForLost || account.reasonForLostOrder || '',
    reasonForLostOrder: account.reasonForLostOrder || account.reasonForLost || '',
    assignedTo: ownerUserId,
    ownerUserId,
    ownerName,
    dealOwner,
    dealCoOwners: account.dealCoOwners || '',
    dealType: account.dealType || '',
    dealSource: account.dealSource || '',
    dealScore: account.dealScore || 0,
    probability: account.probability || null,
    expectedCloseDate: account.expectedClosureDate || null,
    closeDate: account.expectedClosureDate || null,
    expectedClosureDate: account.expectedClosureDate || null,
    createdBy: account.createdBy || actor.id,
    convertedFromAccount: true,
    conversionSource: 'search-account',
    convertedAt: new Date().toISOString(),
    convertedBy: actor.id,
    projectName: account.projectName || '',
    consultantName: account.consultantName || '',
    jobNo: account.jobNo || '',
    city,
    location: city,
    address: account.address || '',
    contactPerson: account.contactPerson || account.contactName || '',
    contactName: account.contactName || account.contactPerson || '',
    contactMobile: account.contactMobile || account.mobile || account.phone || account.contactPhone || '',
    contactPhone: account.contactPhone || account.phone || account.contactMobile || account.mobile || '',
    phone: account.phone || account.contactMobile || account.contactPhone || account.mobile || '',
    contactEmail: account.contactEmail || account.email || '',
    email: account.email || account.contactEmail || '',
    contactDesignation: account.contactDesignation || account.designation || '',
    productCategory: account.productCategory || account.accountCategory || account.customerCategory || '',
    customerCategory: account.customerCategory || account.accountCategory || '',
    customerStatus: account.customerStatus || account.accountStatus || account.status || '',
    companyName: account.company || account.companyName || accountName,
    companyProfile: account.companyProfile || account.company || account.companyName || account.accountCategory || '',
    companyLogo: account.companyLogo || '',
    gstin: account.gstin || '',
    description: account.dealDescription || account.description || account.notes || '',
    notes: `Converted from account ${accountNumber || account.id || ''}`.trim(),
    companyId: account.companyId || actor.companyId || 1,
    organizationId: account.organizationId || account.companyId || actor.companyId || 1,
  }
}

const convertLeadToDeal = async (actor, leadId) => {
  const account = await getLeadById(actor, leadId, { includeGroupScope: false })
  const convertedAt = new Date().toISOString()
  const updatedAccount = await leadRepository.updateLead(normalizeLeadId(leadId), {
    isConverted: true,
    convertedAt,
    convertedBy: actor.id,
    accountId: account.id,
    status: 'convert_to_po',
    stage: 'convert_to_po',
    accountState: 'convert_to_po',
    formData: {
      ...(account.formData || account.raw?.formData || {}),
      ...account,
      isConverted: true,
      convertedAt,
      convertedBy: actor.id,
      accountId: account.id,
      accountState: 'convert_to_po',
      stage: 'convert_to_po',
      status: 'convert_to_po',
    },
  })

  await emitLeadRealtime({
    action: 'updated',
    lead: updatedAccount,
    actor,
    assignedUserId: updatedAccount.assignedTo,
    previousLead: account,
  })

  return { account: updatedAccount }
}

const normalizeBulkIds = (ids) => {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new AppError('Please select at least one account.', 400)
  }

  return Array.from(new Set(ids.map((id) => normalizeLeadId(id))))
}

const bulkAddRemark = async (actor, payload = {}) => {
  const ids = normalizeBulkIds(payload.ids)
  const content = String(payload.content || payload.remark || '').trim()
  const category = String(payload.category || 'general').trim() || 'general'

  if (!content) {
    throw new AppError('Remark is required.', 400)
  }

  const remarks = []

  for (const leadId of ids) {
    await getLeadById(actor, leadId, { includeGroupScope: false })
    const remark = await remarkService.createRemark({
      actor,
      accountId: leadId,
      category,
      content,
      createdBy: actor.id,
    })
    remarks.push(remark)
  }

  return {
    updatedCount: remarks.length,
    remarks,
  }
}

const bulkReassign = async (actor, payload = {}) => {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError('You cannot reassign this lead.', 403)
  }

  const ids = normalizeBulkIds(payload.ids)
  const assignedTo = payload.assignedTo || payload.ownerId || payload.assignedUserId || ''
  const ownerName = normalizeOwnerNameInput(payload.ownerName || payload.accountOwner || '')
  const hasNumericAssignedTo = /^\d+$/.test(String(assignedTo))

  if (!hasNumericAssignedTo && !ownerName) {
    throw new AppError('Assigned user is required.', 400)
  }

  const updatedLeads = []

  for (const leadId of ids) {
    const leadPayload = {
      accountOwner: ownerName,
      ownerName,
    }

    if (hasNumericAssignedTo) {
      leadPayload.assignedTo = assignedTo
      leadPayload.ownerId = assignedTo
      leadPayload.assignedUserId = assignedTo
    }

    const updatedLead = await updateLead(actor, leadId, leadPayload)
    updatedLeads.push(updatedLead)
  }

  return {
    updatedCount: updatedLeads.length,
    records: updatedLeads,
  }
}

const applyCompanyWide = (actor) => ({ ...actor, role: 'admin' })

module.exports = {
  listLeads: (actor, query) => listLeads(applyCompanyWide(actor), query),
  getLeadById: (actor, id) => getLeadById(applyCompanyWide(actor), id),
  createLead,
  updateLead,
  deleteLead,
  frontendDeleteLead,
  convertLeadToDeal,
  bulkAddRemark,
  bulkReassign,
}
