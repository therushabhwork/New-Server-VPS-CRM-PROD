import React from 'react'

const DEFAULT_CUSTOMER_PREVIEW_FIELDS = [
  { key: 'customerName', label: 'Customer Name', fallback: '-' },
  { key: 'accountCategory', label: 'Customer Category', fallback: '-' },
  { key: 'accountOwner', label: 'Customer Owner', fallback: '-' },
  { key: 'accountState', label: 'Customer Status', fallback: 'converted' },
  { key: 'address', label: 'Address', fallback: '-' },
  { key: 'productCategory', label: 'Product Category', fallback: '-' },
  { key: 'projectName', label: 'Project Name', fallback: '-' },
  { key: 'state', label: 'State', fallback: '-' },
  { key: 'industryType', label: 'Industry Type', fallback: '-' },
  { key: 'gstin', label: 'GSTIN', fallback: '-' },
]

/**
 * Reusable, non-editable two-column customer details preview card.
 * Preserves existing frontend data mappings without altering form state or API contracts.
 */
const CustomerDetailsPreview = ({
  details,
  title = 'Customer Details',
  fields = DEFAULT_CUSTOMER_PREVIEW_FIELDS,
}) => {
  if (!details) return null

  return (
    <section className="customer-details-preview" aria-label={title}>
      <div className="customer-details-preview-header">
        <h3>{title}</h3>
      </div>

      <div className="customer-details-preview-grid">
        {fields.map(({ key, label, fallback = '-' }) => {
          const rawValue = details?.[key]
          const displayValue = rawValue !== undefined && rawValue !== null && String(rawValue).trim() !== ''
            ? String(rawValue)
            : fallback

          return (
            <div key={key} className="customer-details-preview-row">
              <span className="customer-details-preview-label">{label}</span>
              <div
                className="customer-details-preview-value"
                role="textbox"
                aria-readonly="true"
                aria-label={label}
              >
                {displayValue}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default CustomerDetailsPreview
