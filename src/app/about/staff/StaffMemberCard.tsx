'use client'

import styles from './staffMemberCard.module.css'
import { ExpandableText } from '@/components/common/text/ExpandableText'
import { motion } from 'motion/react'
import Image from 'next/image'

const mobileCharacterLimit = 100

export function StaffMemberCard({
    name,
    title,
    bio,
    imageUrl,
    contactEmail,
    assistantContactEmail,
}: {
    name: string
    title: string
    bio: string
    imageUrl: string
    contactEmail?: string
    assistantContactEmail?: string
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
                duration: 1,
                ease: [0.25, 1, 0.25, 1],
            }}
        >
            <div className={styles.staffRow}>
                <div className={styles.staffColumn}>
                    <div className={styles.staffCard}>
                        <div className={styles.staffImageContainer}>
                            <Image
                                className={styles.staffImage}
                                src={imageUrl}
                                alt="Staff Member"
                                width={500}
                                height={500}
                            ></Image>
                        </div>
                        <div className={styles.staffContainer}>
                            <div className={styles.staffMainInfo}>
                                <div className={styles.staffMember}>
                                    <h2 className={styles.staffName}>{name}</h2>
                                    <p className={styles.staffTitle}>{title}</p>
                                </div>
                                <p className={styles.staffBio}>{bio}</p>
                                <div className={styles.mobileOnly}>
                                    <ExpandableText
                                        text={bio}
                                        limit={mobileCharacterLimit}
                                    />
                                </div>
                            </div>
                            {(assistantContactEmail !== undefined ||
                                contactEmail !== undefined) && (
                                <div className={styles.contactInfo}>
                                    {assistantContactEmail !== undefined && (
                                        <p className={styles.contactInfoText}>
                                            Assistant Contact:{' '}
                                            {assistantContactEmail}
                                        </p>
                                    )}
                                    {contactEmail !== undefined && (
                                        <a
                                            className={styles.contactButton}
                                            target="_blank"
                                            href={`mailto:${contactEmail}`}
                                        >
                                            Contact
                                        </a>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </motion.div>
    )
}
