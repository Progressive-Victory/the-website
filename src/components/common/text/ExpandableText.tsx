'use client'

import styles from './ExpandableText.module.css'
import { useState } from 'react'

interface ExpandableTextProps {
    text: string
    limit?: number
}

export function ExpandableText({ text, limit = 100 }: ExpandableTextProps) {
    const [expanded, setExpanded] = useState(false)

    const truncated = text.length > limit

    return (
        <div className={styles.expandableTextContainer}>
            <p className={styles.text}>
                {expanded || !truncated
                    ? text
                    : text.slice(0, limit).replace(/\W+$/, '') + '...'}
            </p>

            {truncated && (
                <button
                    className={styles.expandButton}
                    onClick={() => setExpanded(!expanded)}
                >
                    {expanded ? 'Read Less' : 'Read More'}
                </button>
            )}
        </div>
    )
}
