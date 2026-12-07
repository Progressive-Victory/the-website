import { StaffMemberCard } from './StaffMemberCard'
import styles from '@/app/about/staff/staff.module.css'
import { ContentPageFrame } from '@/components/content_sections/ContentSections'
import { HalftoneBackground } from '@/components/halftone/HalftoneBackground'
import { MainLayout } from '@/components/layout/MainLayout'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'PV - Staff',
    description: 'The Progressive Victory staff!',
    openGraph: {
        title: 'PV - Staff',
        description: 'The Progressive Victory staff!',
        url: `https://${process.env.SITE_URL}/`,
        siteName: 'Progressive Victory',
        images: [{ url: `https://${process.env.SITE_URL}/images/banner.png` }],
    },
}

function StaffContent() {
    const lorem =
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.\
                    Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.\
                    Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.\
                    Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.'

    return (
        <ContentPageFrame
            heading={
                <p className={styles.staffHeading}>
                    The{' '}
                    <span className={styles.staffHeadingHighlight}>
                        Progressive Victory
                    </span>{' '}
                    Staff
                </p>
            }
        >
            <StaffMemberCard
                name="Sam Drzymala"
                title="Founder"
                bio={lorem}
                imageUrl="/images/sam_twitter_photo.jpeg"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Benjamin Gilbert-Lif"
                title="Executive Director"
                bio={lorem}
                imageUrl="/images/ben.jpg"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Shellhound"
                title="Tech Director"
                bio={lorem}
                imageUrl="/images/staff_images/shellhound.jpg"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Jenywlfersn"
                title="Community Director"
                bio={lorem}
                imageUrl="/images/protestors-ukraine.jpg"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Jolly Jay"
                title="Operations Director"
                bio={lorem}
                imageUrl="/images/blend_test.png"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Katie B"
                title="Political Director"
                bio={lorem}
                imageUrl="/images/Halftone-Clipboard.webp"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Gunga"
                title="Organizing Director"
                bio={lorem}
                imageUrl="/images/memorial.png"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Noldo"
                title="Media Director"
                bio={lorem}
                imageUrl="/images/Halftone-Phone.webp"
                contactEmail="email@progress.win"
                assistantContactEmail="email@progress.win"
            />
        </ContentPageFrame>
    )
}

export default function Staff() {
    return (
        <MainLayout>
            <HalftoneBackground />
            <StaffContent />
        </MainLayout>
    )
}
