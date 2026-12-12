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
                bio="Sam worked for two decades to help Democratic candidates and elected officials with digital media. 
                    But the drive to destroy political enemies couldn't replace what he was really searching for: connection and community. 
                    When he founded PV, Sam had no idea that he had finally found it. After four years running PV as its executive director, 
                    Sam now serves as chairman of its board of directors. You might find him in PV's Discord with PV members working on the projects that excite him."
                imageUrl="/images/staff_images/sam.jpg"
            />

            <StaffMemberCard
                name="Benjamin Gilbert-Lif"
                title="Executive Director"
                bio={lorem}
                imageUrl="/images/ben.jpg"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Wyndolin Crook"
                title="Tech Director"
                bio={lorem}
                imageUrl="/images/staff_images/shellhound.jpg"
                contactEmail="wyn@progress.win"
            />

            <StaffMemberCard
                name="Jenny Olander"
                title="Community Director"
                bio={lorem}
                imageUrl="/images/protestors-ukraine.jpg"
            />

            <StaffMemberCard
                name="Jay Clark"
                title="Operations Director"
                bio={lorem}
                imageUrl="/images/blend_test.png"
                contactEmail="jay@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Katie Bansil"
                title="Political Director"
                bio={lorem}
                imageUrl="/images/Halftone-Clipboard.webp"
                contactEmail="katie@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Lucious Rodriguez"
                title="Organizing Director"
                bio={lorem}
                imageUrl="/images/memorial.png"
                contactEmail="lucious@progress.win"
                assistantContactEmail="email@progress.win"
            />

            <StaffMemberCard
                name="Leland Culver"
                title="Media Director"
                bio={lorem}
                imageUrl="/images/Halftone-Phone.webp"
                contactEmail="noldo@progress.win"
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
