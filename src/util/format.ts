export function formatCurrency(value?: number) {
    if (value == null || !Number.isFinite(value)) return '—'
    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
}

export function formatCount(value?: number) {
    if (value == null || !Number.isFinite(value)) return '—'
    return value.toLocaleString('en-US')
}

export function formatCurrencyAxis(value: number, step: number): string {
    if (!Number.isFinite(value)) return ''
    let digits = 0
    if (step < 1) digits = 2
    else if (step < 10 && !Number.isInteger(step)) digits = 1

    if (value >= 1_000_000) {
        return `$${(value / 1_000_000).toLocaleString('en-US', {
            maximumFractionDigits: 1,
        })}M`
    }

    if (value >= 10_000) {
        return `$${Math.round(value / 1000).toLocaleString('en-US')}k`
    }

    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    })
}

export function formatCountAxis(value: number): string {
    if (!Number.isFinite(value)) return ''
    const rounded = Math.round(value)
    if (rounded >= 1_000_000) {
        return `${(rounded / 1_000_000).toLocaleString('en-US', {
            maximumFractionDigits: 1,
        })}M`
    }
    if (rounded >= 10_000) {
        return `${Math.round(rounded / 1000).toLocaleString('en-US')}k`
    }
    return rounded.toLocaleString('en-US')
}

export function getPercentage(part: number, total: number): number | null {
    if (!Number.isFinite(total) || total <= 0) return null
    const pct = Math.round((part / total) * 100)
    return Number.isFinite(pct) ? pct : null
}
