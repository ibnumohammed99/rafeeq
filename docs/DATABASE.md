# Rafeeq — Database Architecture

**Status:** Implemented — MVP database architecture
**Database:** MongoDB Atlas
**ODM:** Mongoose
**Architecture:** Document-oriented, user-owned data

---

## 1. Overview

Rafeeq uses MongoDB to manage user accounts, preferences, reusable ibadah activities, daily plans, private reflections, and authentication sessions.

The database architecture prioritizes:

- Data ownership and privacy.
- Historical data integrity.
- Flexible activity planning.
- Timezone-aware daily plans.
- Data validation and consistency.
- Secure authentication and session management.
- Simple and maintainable MVP implementation.
- Future scalability without premature complexity.

The application uses seven primary collections.

## 2. Collections

| Collection              | Responsibility                                            |
| ----------------------- | --------------------------------------------------------- |
| `users`                 | User identity and authentication                          |
| `userpreferences`       | Language, timezone, appearance, and notification settings |
| `activitytemplates`     | Reusable activities and recurring routines                |
| `dailyplans`            | Daily plans and embedded planned activities               |
| `dailyreflections`      | Private daily reflections                                 |
| `sessions`              | Active authentication sessions                            |
| `refreshtokenhistories` | Previously consumed refresh-token records                 |

Activity categories use predefined values rather than a separate collection.

Mongoose automatically generates collection names using its pluralization convention.

## 3. Data Models

### 3.1 User

Stores user identity and authentication information.

**Fields:**

| Field          | Type     | Rules                                                        |
| -------------- | -------- | ------------------------------------------------------------ |
| `_id`          | ObjectId | Automatically generated                                      |
| `name`         | String   | Required, trimmed, 2–100 characters                          |
| `email`        | String   | Required, unique, lowercase, trimmed, maximum 254 characters |
| `passwordHash` | String   | Required, excluded from queries by default                   |
| `isActive`     | Boolean  | Default: `true`                                              |
| `createdAt`    | Date     | Automatically managed                                        |
| `updatedAt`    | Date     | Automatically managed                                        |

**Security requirements:**

- Never store plaintext passwords.
- Hash passwords using bcrypt before saving.
- Use a salt factor of 12.
- Enforce unique email addresses through a database index.
- Exclude password hashes from normal database queries.
- Never expose password hashes through API responses.
- Use password comparison methods rather than comparing hashes directly.

The plaintext password is accepted through a Mongoose virtual setter. A pre-validation hook hashes it into `passwordHash` and clears the temporary plaintext value. The plaintext password is never persisted.

### 3.2 UserPreference

Stores individual user settings.

**Fields:**

| Field           | Type     | Rules                                         |
| --------------- | -------- | --------------------------------------------- |
| `_id`           | ObjectId | Automatically generated                       |
| `user`          | ObjectId | Required reference to User, unique            |
| `language`      | String   | `en`, `am`, `om`; default: `en`               |
| `timezone`      | String   | Required, valid IANA timezone; default: `UTC` |
| `theme`         | String   | `light`, `dark`, `system`; default: `system`  |
| `notifications` | Object   | Embedded notification preferences             |
| `createdAt`     | Date     | Automatically managed                         |
| `updatedAt`     | Date     | Automatically managed                         |

**Notification preferences:**

| Field                        | Type    | Default |
| ---------------------------- | ------- | ------- |
| `enabled`                    | Boolean | `true`  |
| `morningReminder`            | Boolean | `true`  |
| `eveningReminder`            | Boolean | `true`  |
| `unfinishedActivityReminder` | Boolean | `true`  |

**Relationship:** One User has one UserPreference document.

**Index:**

- `{ user: 1 }` — unique.

**Timezone validation:**

Timezone values are validated against the runtime's supported timezone identifiers using `Intl.DateTimeFormat`.

Examples:

- `Africa/Addis_Ababa`
- `Africa/Nairobi`
- `Europe/London`
- `Asia/Dubai`
- `UTC`

### 3.3 ActivityTemplate

Stores reusable activities and recurring routines.

**Fields:**

| Field         | Type     | Description                               |
| ------------- | -------- | ----------------------------------------- |
| `_id`         | ObjectId | Automatically generated                   |
| `user`        | ObjectId | Required reference to User                |
| `name`        | String   | Required, trimmed, 2–100 characters       |
| `description` | String   | Optional, trimmed, maximum 500 characters |
| `category`    | String   | Required predefined category slug         |
| `target`      | Number   | Required, finite, minimum 1               |
| `unit`        | String   | Required measurement unit                 |
| `obligation`  | String   | User-selected activity classification     |
| `schedule`    | Object   | Recurrence configuration                  |
| `isActive`    | Boolean  | Default: `true`                           |
| `createdAt`   | Date     | Automatically managed                     |
| `updatedAt`   | Date     | Automatically managed                     |

**Supported units:**

- `count`
- `pages`
- `minutes`
- `rakah`
- `days`
- `boolean`

A boolean activity represents a single completion state and therefore must have a target of exactly `1`.

**Supported obligation values:**

- `fard`
- `sunnah`
- `nafl`
- `personal`

This field represents the user's classification of an activity. Rafeeq must not automatically assign religious classifications or present user-defined classifications as religious rulings.

#### Schedule configuration

The schedule contains:

| Field           | Type             | Description                           |
| --------------- | ---------------- | ------------------------------------- |
| `frequency`     | String           | Recurrence frequency                  |
| `daysOfWeek`    | Array of Numbers | Selected weekdays                     |
| `onceDate`      | String or null   | Specific date for one-time activities |
| `preferredTime` | String or null   | Preferred time in `HH:mm` format      |

**Supported frequencies:**

- `daily`
- `weekly`
- `selected_days`
- `once`

**Weekday representation:**

Numbers range from `0` to `6`, following JavaScript's weekday convention:

- `0` — Sunday
- `1` — Monday
- `2` — Tuesday
- `3` — Wednesday
- `4` — Thursday
- `5` — Friday
- `6` — Saturday

**Schedule validation rules:**

| Frequency       | Validation                                      |
| --------------- | ----------------------------------------------- |
| `daily`         | No selected weekdays and no `onceDate`          |
| `weekly`        | Exactly one selected weekday and no `onceDate`  |
| `selected_days` | At least one selected weekday and no `onceDate` |
| `once`          | No selected weekdays and a valid `onceDate`     |

Additional validation:

- Weekday values must be integers between 0 and 6.
- Duplicate weekdays are not allowed.
- Dates must follow `YYYY-MM-DD`.
- Impossible calendar dates are rejected.
- Preferred times must follow `HH:mm`.

#### Supported Activity Categories

Rafeeq initially supports ten predefined categories covering worship, learning, character, relationships, and personal development.

|   # | Backend slug        | English                             | አማርኛ                 | Afaan Oromo                |
| --: | ------------------- | ----------------------------------- | -------------------- | -------------------------- |
|   1 | `salah`             | Salah                               | ሰላት                  | Salaata                    |
|   2 | `quran`             | Qur'an                              | ቁርአን                 | Qur'aana                   |
|   3 | `dhikr`             | Dhikr                               | ዚክር                  | Zikrii                     |
|   4 | `dua`               | Dua                                 | ዱዓ                   | Du'aa                      |
|   5 | `fasting`           | Fasting                             | ጾም                   | Sooma                      |
|   6 | `sadaqah`           | Sadaqah                             | ሰደቃ                  | Sadaqaa                    |
|   7 | `islamic_knowledge` | Islamic Knowledge                   | እስላማዊ ዕውቀት           | Beekumsa Islaamaa          |
|   8 | `character`         | Character & Good Deeds              | ስነ-ምግባር እና መልካም ስራ   | Amala Gaarii               |
|   9 | `family_community`  | Family & Community                  | ቤተሰብ እና ማኅበረሰብ       | Maatii fi Hawaasa          |
|  10 | `self_development`  | Self-Control & Personal Development | ራስን መግታት እና የግል እድገት | Of To'achuu fi Of Guddisuu |

**Category implementation rules:**

- Store backend slugs, not translated display names.
- Translate category labels through the frontend localization system.
- Validate categories against predefined values.
- Allow users to create custom activities within these categories.
- Each activity has one primary category.
- Categories are not separate database documents in the MVP.
- Category selection should remain flexible and easy to change.

**Activity examples:**

- `salah`: Performing salah and maintaining prayer routines.
- `quran`: Recitation, memorization, and revision.
- `dhikr`: Morning and evening adhkar.
- `dua`: Personal supplications.
- `fasting`: Ramadan fasting and voluntary fasting.
- `sadaqah`: Charity and supporting others.
- `islamic_knowledge`: Studying Islamic books and attending lessons.
- `character`: Controlling anger, honesty, and good manners.
- `family_community`: Maintaining family ties, helping parents, and supporting neighbours.
- `self_development`: Building discipline, improving habits, and reducing distractions.

**Index:**

- `{ user: 1, isActive: 1 }`

Activity templates are owned by their users.

### 3.4 DailyPlan

Stores the user's generated or manually created daily plan.

**Fields:**

| Field        | Type           | Description                              |
| ------------ | -------------- | ---------------------------------------- |
| `_id`        | ObjectId       | Automatically generated                  |
| `user`       | ObjectId       | Required reference to User               |
| `localDate`  | String         | Valid local calendar date (`YYYY-MM-DD`) |
| `timezone`   | String         | Required valid IANA timezone             |
| `source`     | String         | `generated`, `manual`, `mixed`           |
| `ramadanDay` | Number or null | Optional Ramadan day                     |
| `activities` | Array          | Embedded planned activities              |
| `createdAt`  | Date           | Automatically managed                    |
| `updatedAt`  | Date           | Automatically managed                    |

**Validation rules:**

- `localDate` must be a valid calendar date in `YYYY-MM-DD` format.
- `timezone` must be a valid timezone identifier.
- `source` must be one of the supported values.
- `ramadanDay` must be null or an integer between 1 and 30.

#### Embedded Planned Activity

Each planned activity stores a historical snapshot of the activity at the time it was added to the daily plan.

**Fields:**

| Field           | Type             | Description                           |
| --------------- | ---------------- | ------------------------------------- |
| `templateId`    | ObjectId or null | Optional ActivityTemplate reference   |
| `activityName`  | String           | Required, trimmed, 2–100 characters   |
| `category`      | String           | Required category slug                |
| `description`   | String           | Optional, maximum 500 characters      |
| `target`        | Number           | Required finite number, minimum 1     |
| `completed`     | Number           | Recorded progress, from 0 to target   |
| `unit`          | String           | Required measurement unit             |
| `obligation`    | String           | User-selected activity classification |
| `scheduledTime` | String or null   | Optional time in `HH:mm` format       |
| `status`        | String           | Activity completion status            |
| `completedAt`   | Date or null     | Completion timestamp                  |

**Supported units:**

- `count`
- `pages`
- `minutes`
- `rakah`
- `days`
- `boolean`

**Supported obligation values:**

- `fard`
- `sunnah`
- `nafl`
- `personal`

**Supported statuses:**

- `pending`
- `completed`
- `partial`
- `skipped`

**Progress and status validation:**

| Status      | Required conditions                            |
| ----------- | ---------------------------------------------- |
| `pending`   | `completed = 0`, `completedAt = null`          |
| `completed` | `completed = target`, `completedAt` required   |
| `partial`   | `0 < completed < target`, `completedAt = null` |
| `skipped`   | `completed = 0`, `completedAt = null`          |

Additional rules:

- Completion cannot be negative.
- Completion cannot exceed the target.
- Boolean activities must have a target of exactly `1`.
- Boolean activity completion must be either `0` or `1`.
- A completed activity must have a completion timestamp.
- A partially completed activity must have progress greater than zero but less than its target.

**Historical integrity:**

- Template changes must not rewrite existing daily plans.
- Activity names, targets, descriptions, and categories are preserved as snapshots.
- Deleting a template must not delete historical planned activities.
- Custom one-time activities may have `templateId: null`.
- Historical category slugs remain stored even if category display names change.

**Index:**

- `{ user: 1, localDate: 1 }` — unique.

This guarantees one daily plan per user per local calendar date.

### 3.5 DailyReflection

Stores private daily reflections.

**Fields:**

| Field               | Type           | Description                              |
| ------------------- | -------------- | ---------------------------------------- |
| `_id`               | ObjectId       | Automatically generated                  |
| `user`              | ObjectId       | Required reference to User               |
| `localDate`         | String         | Valid local calendar date (`YYYY-MM-DD`) |
| `mood`              | String or null | Optional mood selection                  |
| `gratitude`         | String         | Gratitude entry                          |
| `reflection`        | String         | Daily reflection                         |
| `tomorrowIntention` | String         | Intention for the next day               |
| `createdAt`         | Date           | Automatically managed                    |
| `updatedAt`         | Date           | Automatically managed                    |

**Supported mood values:**

- `great`
- `good`
- `okay`
- `difficult`
- `challenging`

The mood field defaults to `null`.

**Text validation:**

- `gratitude`: Maximum 500 characters.
- `reflection`: Maximum 2,000 characters.
- `tomorrowIntention`: Maximum 500 characters.

Text fields are trimmed and default to empty strings.

**Privacy requirements:**

- Reflections are private by default.
- Only the owner can read, update, or delete their reflections.
- Reflection content should not be returned unnecessarily in dashboard queries.

**Index:**

- `{ user: 1, localDate: 1 }` — unique.

This allows one editable reflection per user per local calendar date.

### 3.6 Session

Stores active authentication sessions.

Each successful registration or login creates a new session.

**Fields:**

| Field               | Type         | Rules                                              |
| ------------------- | ------------ | -------------------------------------------------- |
| `_id`               | ObjectId     | Automatically generated                            |
| `user`              | ObjectId     | Required reference to User                         |
| `tokenHash`         | String       | Required, unique, excluded from queries by default |
| `userAgent`         | String       | Trimmed, maximum 500 characters, default empty     |
| `ipAddress`         | String       | Trimmed, maximum 45 characters, default empty      |
| `expiresAt`         | Date         | Required idle expiration                           |
| `absoluteExpiresAt` | Date         | Required fixed expiration                          |
| `revokedAt`         | Date or null | Defaults to null                                   |
| `lastUsedAt`        | Date or null | Defaults to null                                   |
| `createdAt`         | Date         | Automatically managed                              |
| `updatedAt`         | Date         | Automatically managed                              |

**Refresh-token storage:**

- Raw refresh tokens are never stored in MongoDB.
- The active refresh token is hashed using SHA-256.
- The hash is stored in `tokenHash`.
- The hash must be a 64-character lowercase hexadecimal string.
- The token hash is unique.
- The field is excluded from normal queries by default.

#### Session expiration

Rafeeq uses two expiration limits:

| Expiration          | Duration | Behavior                          |
| ------------------- | -------: | --------------------------------- |
| Idle expiration     |   7 days | Extended after successful refresh |
| Absolute expiration |  30 days | Fixed and never extended          |

The effective session expiration is the earlier of the idle and absolute expiration.

A successful refresh:

1. Validates the existing refresh token.
2. Verifies the session has not expired or been revoked.
3. Verifies the CSRF token.
4. Atomically replaces the active refresh-token hash.
5. Extends idle expiration without exceeding absolute expiration.
6. Records the consumed token in RefreshTokenHistory.
7. Issues a new access token and refresh token.

The absolute expiration is checked by application logic. The MongoDB TTL index only performs automatic cleanup using `expiresAt`.

**Indexes:**

- `{ user: 1 }` — supports user session lookup.
- `{ tokenHash: 1 }` — unique.
- `{ expiresAt: 1 }` — TTL index with `expireAfterSeconds: 0`.

The TTL index removes expired session documents asynchronously. It is a cleanup mechanism, not an authorization mechanism.

Application authentication middleware must independently reject expired or revoked sessions.

### 3.7 RefreshTokenHistory

Stores hashes of previously consumed refresh tokens.

This collection supports refresh-token replay detection.

**Fields:**

| Field        | Type     | Rules                                              |
| ------------ | -------- | -------------------------------------------------- |
| `_id`        | ObjectId | Automatically generated                            |
| `session`    | ObjectId | Required reference to Session                      |
| `user`       | ObjectId | Required reference to User                         |
| `tokenHash`  | String   | Required, unique, excluded from queries by default |
| `consumedAt` | Date     | Required, defaults to current time                 |
| `expiresAt`  | Date     | Required retention expiration                      |
| `createdAt`  | Date     | Automatically managed                              |
| `updatedAt`  | Date     | Automatically managed                              |

**Security requirements:**

- Never store consumed raw refresh tokens.
- Store only SHA-256 hashes.
- Retain consumed-token records until the associated session's original absolute expiration.
- Never extend the retention period based on subsequent refresh operations.

#### Replay detection

When a refresh token is presented:

1. Rafeeq first attempts to identify an active session using its token hash.
2. If the token is active, the application attempts an atomic rotation.
3. The consumed token hash is recorded in RefreshTokenHistory.
4. If the token is no longer active, the application checks whether it exists in token history.
5. If an unexpired history record is found and the associated CSRF token is valid, the associated session is revoked.
6. The refresh request is rejected.

This protects against reuse of previously consumed refresh tokens.

The implementation uses a MongoDB transaction so token rotation, history creation, and replay-related session revocation are committed atomically.

**Indexes:**

- `{ tokenHash: 1 }` — unique.
- `{ session: 1, consumedAt: -1 }` — supports session history lookup.
- `{ expiresAt: 1 }` — TTL index with `expireAfterSeconds: 0`.

The TTL index removes expired history records asynchronously.

## 4. Relationships

```text
User
 ├── UserPreference (1:1)
 ├── ActivityTemplate (1:many)
 ├── DailyPlan (1:many)
 │    └── Embedded Planned Activities
 │         └── Optional ActivityTemplate reference
 ├── DailyReflection (1:many)
 └── Session (1:many)
      └── RefreshTokenHistory (1:many)
```

All user-owned records must maintain an explicit reference to their owner.

The optional `templateId` inside a planned activity is a historical reference, not a dependency that controls the lifetime of the embedded snapshot.

RefreshTokenHistory records are associated with both their session and user.

MongoDB references do not automatically enforce ownership or cascade deletion. Application services must enforce the relevant ownership and lifecycle rules.

## 5. Database Indexes

The following indexes are defined by the Mongoose schemas.

| Collection          | Index                                | Purpose                           |
| ------------------- | ------------------------------------ | --------------------------------- |
| User                | `{ email: 1 }` — unique              | Prevent duplicate accounts        |
| UserPreference      | `{ user: 1 }` — unique               | One preference document per user  |
| ActivityTemplate    | `{ user: 1, isActive: 1 }`           | Retrieve active user activities   |
| DailyPlan           | `{ user: 1, localDate: 1 }` — unique | One plan per user per day         |
| DailyReflection     | `{ user: 1, localDate: 1 }` — unique | One reflection per user per day   |
| Session             | `{ user: 1 }`                        | Retrieve user sessions            |
| Session             | `{ tokenHash: 1 }` — unique          | Identify active refresh tokens    |
| Session             | `{ expiresAt: 1 }` — TTL             | Clean up expired sessions         |
| RefreshTokenHistory | `{ tokenHash: 1 }` — unique          | Detect previously consumed tokens |
| RefreshTokenHistory | `{ session: 1, consumedAt: -1 }`     | Retrieve session token history    |
| RefreshTokenHistory | `{ expiresAt: 1 }` — TTL             | Clean up expired token history    |

**Important index considerations:**

- Unique indexes enforce uniqueness at the database level.
- TTL indexes perform asynchronous document cleanup.
- Application-level authorization must not depend on TTL cleanup timing.
- Index definitions must be verified against actual MongoDB Atlas indexes.
- Production index changes should be managed deliberately rather than relying blindly on automatic index creation.

## 6. Date and Time Handling

Rafeeq distinguishes between local calendar dates and actual timestamps.

- Store calendar dates as ISO date strings (`YYYY-MM-DD`) in `localDate`.
- Store actual timestamps using MongoDB Date.
- Store user timezones using IANA timezone identifiers.
- Generate daily plans using the user's local calendar date.
- Preserve the timezone used when a daily plan is created.
- Do not assume that the server's timezone is the user's timezone.

**Examples:**

- `Africa/Addis_Ababa`
- `Africa/Nairobi`
- `Europe/London`
- `UTC`

Daily plans and reflections use the user's local calendar date as their logical date.

Session expiration and token-consumption timestamps represent actual instants and are stored as Date values.

## 7. Authentication and Transaction Architecture

Authentication operations use MongoDB sessions and transactions where multiple related documents must remain consistent.

### Registration

Registration performs the following operations in a transaction:

1. Create the User document.
2. Create the associated UserPreference document.
3. Create the initial Session.
4. Commit the transaction.

If an operation fails, the transaction is aborted rather than leaving partially created registration records.

### Login

Login:

1. Finds the user by email.
2. Retrieves the password hash for password verification.
3. Rejects invalid credentials or inactive accounts.
4. Creates a new authentication session.
5. Issues access and refresh tokens.

### Logout

Logout revokes the authenticated session by setting `revokedAt`.

Subsequent authenticated requests must reject that session.

### Refresh

Refresh-token rotation uses a MongoDB transaction to coordinate:

- Active refresh-token replacement.
- Session expiration extension.
- Consumed-token history creation.
- Replay-related session revocation.

### Transaction requirements

MongoDB transactions require a replica set or sharded cluster.

The Atlas deployment used by Rafeeq must support transactions.

Integration tests verify transaction support before executing authentication tests.

## 8. Security and Data Ownership

Every user-owned document must be scoped to its authenticated owner.

**Backend requirements:**

- Never trust a user ID supplied by the frontend as proof of ownership.
- Derive ownership from the authenticated user.
- Include the authenticated user ID in database queries.
- Validate incoming data before persistence.
- Prevent unauthorized access to another user's plans and reflections.
- Protect password hashes and authentication credentials.
- Store only hashed refresh tokens.
- Use environment variables for database credentials.
- Never expose database connection strings or secrets.
- Revoke sessions when authentication security requirements demand it.

A Mongoose reference does not automatically enforce ownership or authorization.

### Authentication privacy

- Passwords are hashed before persistence.
- Access tokens have a short lifetime.
- Refresh tokens are rotated.
- Consumed refresh-token hashes are retained for replay detection.
- Sessions can be revoked.
- Session expiration is checked by application logic.
- Authentication cookies are configured as HttpOnly, SameSite=Lax, and Secure in production.

Origin validation is required for browser state-changing requests. Authenticated state-changing operations require a session-bound CSRF token. Registration and login require Origin validation but do not require a CSRF token.

## 9. Architectural Decisions

| Decision                                                 | Reason                                            |
| -------------------------------------------------------- | ------------------------------------------------- |
| Separate ActivityTemplate and DailyPlan                  | Preserve historical activity data                 |
| Embed planned activities                                 | Keep daily plans self-contained                   |
| Separate DailyReflection                                 | Privacy and smaller dashboard queries             |
| Merge notification settings into UserPreference          | Simpler MVP architecture                          |
| Use localDate strings                                    | Avoid timezone-related calendar-date ambiguity    |
| Validate IANA timezones                                  | Prevent unsupported timezone values               |
| Unique compound indexes                                  | Enforce one plan/reflection per user per day      |
| Predefined activity categories                           | Consistent categorization and simpler validation  |
| Store category slugs                                     | Language-independent database values              |
| Validate activity schedules                              | Prevent contradictory recurrence configurations   |
| Validate activity progress and status                    | Maintain consistent completion records            |
| Separate Session from User                               | Support independent authentication sessions       |
| Hash refresh tokens                                      | Avoid storing reusable authentication credentials |
| Store consumed-token history                             | Detect refresh-token replay                       |
| Use idle and absolute expiration                         | Balance session usability and security            |
| Use TTL indexes                                          | Automatically clean up expired records            |
| Use transactions for authentication lifecycle operations | Maintain consistency across related documents     |
| Postpone cached progress summaries                       | Avoid premature optimization                      |

## 10. Operational Considerations

### TTL cleanup

MongoDB TTL deletion is asynchronous.

A document whose expiration time has passed may remain in the collection temporarily.

Therefore:

- Never treat TTL deletion as proof that a session is valid or invalid.
- Check session expiration in application logic.
- Check refresh-token history expiration in application queries.
- Treat TTL indexes as storage-cleanup mechanisms.

### Rate limiting

The current API rate limiter uses an in-memory store.

This is suitable for a single-process deployment but does not provide shared rate-limit state across multiple application instances.

A shared store should be introduced before horizontal scaling.

### Database connections

The application uses Mongoose to manage database connections.

Database connectivity must be established before the HTTP server begins accepting requests.

Graceful shutdown must close the HTTP server and release the database connection.

## 11. Future Considerations

Not included in the initial MVP:

- Advanced notification delivery.
- Offline synchronization.
- Advanced analytics and cached summaries.
- AI-powered planning.
- Community and social features.
- Advanced Ramadan and Hijri calendar integrations.
- Shared distributed rate-limiting infrastructure.
- Advanced session-management interfaces.
- Automated database backup and recovery workflows.

These features must not compromise the integrity, privacy, or security of the existing data model.

---

**Core principle: Consistency over perfection.**

Rafeeq should preserve users' historical activity records while allowing their future routines and goals to evolve.
