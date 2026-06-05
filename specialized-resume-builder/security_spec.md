# Firestore Security Specification

This security specification defines access controls, data validation rules, and threat vectors for the Specialized Resume Builder application.

## 1. Data Invariants

- **Ownership and Isolation**: A resume can only be accessed or modified by its owner (`userId` field). There are no global or public resumes.
- **Hierarchical Authorization**: Resume versions inside `/resumes/{resumeId}/versions/{versionId}` derive their authorizations strictly from the parent `/resumes/{resumeId}`. A user can only access/write versions if they own the parent resume.
- **Key Validation**: Fields are typed strictly (e.g., `title` must be a string <= 200 characters). Checkpoints require valid references.
- **Immutable Timestamps**: `createdAt` can never be edited after creation. `updatedAt` must always match `request.time`.

## 2. Threat Vector Checklist (The Hardened Analysis)

1. **Identity Spoofing**: An attacker tries to write in a resume document with their own `userId` but an ID belonging to another user.
2. **State Shortcutting & Integrity Breach**: Passing a ghost field or unsupported format of structural parameters (e.g. inject string as list representation in `layoutOrder`).
3. **Denial of Wallet (DoW) ID Poisoning**: Trying to write a resume with a 50KB alphanumeric string as `resumeId` or using special characters.
4. **Version Spoofing / Relational Leak**: Writing a version document directly into a parent resume owned by another user.
5. **Orphaned Version Write**: Multi-batch sync failure or creating loose versions.

## 3. Security Rules Draft

The corresponding security rules will be defined in `firestore.rules` adhering to these conditions.
