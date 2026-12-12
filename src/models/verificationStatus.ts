import { VerificationStatus } from 'pv-contracts/data'

export const verificationStatusOptions = [
    { value: VerificationStatus.UNVERIFIED, label: 'Unverified' },
    {
        value: VerificationStatus.PARTIALLY_VERIFIED,
        label: 'Partially Verified',
    },
    { value: VerificationStatus.VERIFIED, label: 'Verified' },
    { value: VerificationStatus.VERIFIED_PLUS, label: 'Verified Plus' },
]
