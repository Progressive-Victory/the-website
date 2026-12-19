'use client'

import styles from './volunteer.module.css'
import { useInView } from '@/util/hooks'
import { motion } from 'motion/react'
import Image from 'next/image'
import { useState, useEffect, useRef } from 'react'

// Changes to this language require explicit approval. Do not change without permission.
const actions = [
    {
        image: '/images/Halftone-Handshake.webp',
        title: 'Relational Organizing',
        description:
            'Even if we already vote in every election, we all know people who don’t. Making sure our friends and family understand the importance of engaged citizenship is our first responsibility, and we’ve got resources to help make those conversations easy.',
    },
    {
        image: '/images/Halftone-Phone.webp',
        title: 'Canvassing & Phonebanking',
        description:
            'To voters in key races. We’re reaching out to identify supporters, offer voting resources, and mobilize supporters. Action is the key to creating Progressive Victories!',
    },
    {
        image: '/images/Halftone-Clipboard.webp',
        title: 'Learn Political Action',
        description:
            'What goes into creating a progressive victory and how to achieve them yourself! We’re teaching volunteers the skills needed to effectively organize and achieve a political project goal.',
    },
]

export function Volunteer() {
    const [visible, setVisible] = useState(false)
    const { observe } = useInView((value: boolean) => {
        if (value) setVisible(value)
    })
    const divRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (divRef.current) observe(divRef.current)
    }, [observe])

    return (
        <div className={styles.container}>
            <h1 className={styles.title}>
                What Can <span className={styles.highlight}>You </span> Do?
            </h1>

            <div className={styles.cardsWrapper}>
                {visible &&
                    actions.map((action, index) => (
                        <Card
                            key={action.title}
                            image={action.image}
                            title={action.title}
                            delay={index * 0.2}
                            description={action.description}
                        />
                    ))}
            </div>

            <div ref={divRef} />
        </div>
    )
}

function Card({
    image,
    title,
    description,
    delay = 0,
}: {
    image: string
    title: string
    description: string
    delay?: number
}) {
    return (
        <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{
                duration: 1.0,
                delay,
                ease: 'backInOut',
            }}
            className={styles.card}
        >
            <Image src={image} alt={title} width={86} height={86} />

            <div className={styles.cardContent}>
                <h1 className={styles.cardTitle}>{title}</h1>
                <p className={styles.cardDescription}>{description}</p>
            </div>
        </motion.div>
    )
}
