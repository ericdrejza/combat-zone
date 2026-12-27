# Validation pipeline

This document defines section 12 of the design.

### 12. Validation Pipeline

- Pipeline-based architecture:

  - Action → Validators[] → Result → Redux state commit or warning

- Validators:

- MovementValidator
- EdgeValidator
- EngagementValidator
- ZoneIntegrityValidator
