# Rafeeq — Database Architecture

**Status:** Approved for MVP implementation
**Database:** MongoDB Atlas
**ODM:** Mongoose
**Architecture:** Document-oriented, user-owned data

---

## 1. Overview

Rafeeq uses MongoDB to manage user accounts, preferences, reusable ibadah activities, daily plans, and personal reflections.

The database architecture prioritizes:

- Data ownership and privacy.
- Historical data integrity.
- Flexible activity planning.
- Timezone-aware daily plans.
- Data validation and consistency.
- Simple and maintainable MVP implementation.
- Future scalability without premature complexity.

## 2. Collections

The MVP uses five primary collections.

| Collection       | Responsibility                                           |
| ---------------- | -------------------------------------------------------- |
| User             | User identity and authentication                         |
| UserPreference   | Language, timezone, appearance and notification settings |
| ActivityTemplate | Reusable activities and recurring routines               |
| DailyPlan        | Daily plans and embedded planned activities              |
| DailyReflection  | Private daily reflections                                |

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
- Enforce unique email addresses.
- Exclude password hashes from normal database queries.
- Never expose password hashes through API responses.
- Use password comparison methods rather than comparing hashes directly.

The plain-text password is accepted through a Mongoose virtual field and is never persisted.

### 3.2 UserPreference

Stores individual user settings.

**Fields:**

| Field           | Type     | Rules                                         |
| --------------- | -------- | --------------------------------------------- |
| `_id`           | ObjectId | Automatically generated                       |
| `user`          | ObjectId | Required, reference to User, unique           |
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

| Field         | Type     | Description                          |
| ------------- | -------- | ------------------------------------ |
| `_id`         | ObjectId | Automatically generated              |
| `user`        | ObjectId | Required reference to User           |
| `name`        | String   | Activity name                        |
| `description` | String   | Optional description                 |
| `category`    | String   | Predefined category slug             |
| `target`      | Number   | Intended activity target             |
| `unit`        | String   | Measurement unit                     |
| `obligation`  | String   | User-defined activity classification |
| `schedule`    | Object   | Recurrence configuration             |
| `isActive`    | Boolean  | Whether the template is active       |
| `createdAt`   | Date     | Automatically managed                |
| `updatedAt`   | Date     | Automatically managed                |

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
| `onceDate`      | String           | Specific date for one-time activities |
| `preferredTime` | String           | Preferred time in `HH:mm` format      |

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

| Frequency       | Validation                                  |
| --------------- | ------------------------------------------- |
| `daily`         | No selected weekdays and no `onceDate`      |
| `weekly`        | Exactly one selected weekday                |
| `selected_days` | At least one selected weekday               |
| `once`          | No selected weekdays and a valid `onceDate` |

Additional validation:

- Weekday values must be integers between 0 and 6.
- Duplicate weekdays are not allowed.
- Dates must follow `YYYY-MM-DD`.
- Impossible calendar dates are rejected.
- Preferred times must follow `HH:mm`.

#### Supported Activity Categories

Rafeeq initially supports ten predefined categories covering worship, learning, character, relationships and personal development.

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
- `quran`: Recitation, memorization and revision.
- `dhikr`: Morning and evening adhkar.
- `dua`: Personal supplications.
- `fasting`: Ramadan fasting and voluntary fasting.
- `sadaqah`: Charity and supporting others.
- `islamic_knowledge`: Studying Islamic books and attending lessons.
- `character`: Controlling anger, honesty and good manners.
- `family_community`: Maintaining family ties, helping parents and supporting neighbours.
- `self_development`: Building discipline, improving habits and reducing distractions.

**Index:**

- `{ user: 1, isActive: 1 }`

Activity templates are owned by their users.

### 3.4 DailyPlan

Stores the user's generated or manually created daily plan.

**Fields:**

| Field        | Type           | Description                        |
| ------------ | -------------- | ---------------------------------- |
| `_id`        | ObjectId       | Automatically generated            |
| `user`       | ObjectId       | Required reference to User         |
| `localDate`  | String         | Local calendar date (`YYYY-MM-DD`) |
| `timezone`   | String         | Valid IANA timezone identifier     |
| `ramadanDay` | Number or null | Ramadan day, when applicable       |
| `source`     | String         | `generated`, `manual`, `mixed`     |
| `activities` | Array          | Embedded planned activities        |
| `createdAt`  | Date           | Automatically managed              |
| `updatedAt`  | Date           | Automatically managed              |

**Validation rules:**

- `localDate` must be a valid calendar date in `YYYY-MM-DD` format.
- `timezone` must be a valid timezone identifier.
- `ramadanDay` must be null or an integer between 1 and 30.
- `source` must be one of the supported values.

#### Embedded Planned Activity

Each planned activity stores a historical snapshot of the activity at the time it was added to the daily plan.

**Fields:**

| Field           | Type             | Description                         |
| --------------- | ---------------- | ----------------------------------- |
| `templateId`    | ObjectId or null | Optional ActivityTemplate reference |
| `activityName`  | String           | Activity name snapshot              |
| `category`      | String           | Category slug snapshot              |
| `description`   | String           | Description snapshot                |
| `target`        | Number           | Intended target                     |
| `completed`     | Number           | Recorded progress                   |
| `unit`          | String           | Measurement unit                    |
| `obligation`    | String           | Activity classification             |
| `scheduledTime` | String           | Optional scheduled time             |
| `status`        | String           | Activity completion status          |
| `completedAt`   | Date or null     | Completion timestamp                |

**Historical integrity:**

- Template changes must not rewrite existing daily plans.
- Activity names, targets and categories are preserved as snapshots.
- Deleting a template must not delete historical planned activities.
- Custom one-time activities may have `templateId: null`.
- Historical category slugs remain stored even if category display names change.

#### Progress and status validation

Supported statuses:

- `pending`
- `completed`
- `partial`
- `skipped`

| Status      | Required conditions                            |
| ----------- | ---------------------------------------------- |
| `pending`   | `completed = 0`, `completedAt = null`          |
| `completed` | `completed = target`, `completedAt` required   |
| `partial`   | `0 < completed < target`, `completedAt = null` |
| `skipped`   | `completed = 0`, `completedAt = null`          |

Additional rules:

- Completion cannot be negative.
- Completion cannot exceed the target.
- Boolean-style activities must have a target of `1`.
- Boolean-style completion must be either `0` or `1`.
- A completed activity must have a completion timestamp.
- A partially completed activity must have progress greater than zero but less than its target.

**Index:**

- `{ user: 1, localDate: 1 }` — unique.

This guarantees one daily plan per user per local calendar date.

### 3.5 DailyReflection

Stores private daily reflections.

**Fields:**

| Field               | Type           | Description                        |
| ------------------- | -------------- | ---------------------------------- |
| `_id`               | ObjectId       | Automatically generated            |
| `user`              | ObjectId       | Required reference to User         |
| `localDate`         | String         | Local calendar date (`YYYY-MM-DD`) |
| `mood`              | String or null | Optional mood selection            |
| `gratitude`         | String         | Gratitude entry                    |
| `reflection`        | String         | Daily reflection                   |
| `tomorrowIntention` | String         | Intention for the next day         |
| `createdAt`         | Date           | Automatically managed              |
| `updatedAt`         | Date           | Automatically managed              |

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
- Only the owner can read, update or delete their reflections.
- Reflection content should not be returned unnecessarily in dashboard queries.

**Index:**

- `{ user: 1, localDate: 1 }` — unique.

This allows one editable reflection per user per local calendar date.

## 4. Relationships

```text
User
 ├── UserPreference (1:1)
 ├── ActivityTemplate (1:many)
 ├── DailyPlan (1:many)
 │    └── Embedded Planned Activities
 │         └── Optional ActivityTemplate reference
 └── DailyReflection (1:many)
```

All user-owned records must maintain an explicit reference to their owner.

The optional `templateId` inside a planned activity is a historical reference, not a dependency that controls the lifetime of the embedded snapshot.

## 5. Database Indexes

| Collection       | Index                                | Purpose                          |
| ---------------- | ------------------------------------ | -------------------------------- |
| User             | `{ email: 1 }` — unique              | Prevent duplicate accounts       |
| UserPreference   | `{ user: 1 }` — unique               | One preference document per user |
| ActivityTemplate | `{ user: 1, isActive: 1 }`           | Retrieve active user activities  |
| DailyPlan        | `{ user: 1, localDate: 1 }` — unique | One plan per user per day        |
| DailyReflection  | `{ user: 1, localDate: 1 }` — unique | One reflection per user per day  |

Mongoose schema index definitions must also be verified against actual MongoDB Atlas indexes during integration testing.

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

## 7. Security and Data Ownership

Every user-owned document must be scoped to its authenticated owner.

**Backend requirements:**

- Never trust a user ID supplied by the frontend as proof of ownership.
- Derive ownership from the authenticated user.
- Include the authenticated user ID in database queries.
- Validate incoming data before persistence.
- Prevent unauthorized access to another user's plans and reflections.
- Protect password hashes and authentication credentials.
- Use environment variables for database credentials.
- Never expose database connection strings or secrets.

A Mongoose reference does not automatically enforce ownership or authorization.

## 8. Architectural Decisions

| Decision                                        | Reason                                           |
| ----------------------------------------------- | ------------------------------------------------ |
| Separate ActivityTemplate and DailyPlan         | Preserve historical activity data                |
| Embed planned activities                        | Keep daily plans self-contained                  |
| Separate DailyReflection                        | Privacy and smaller dashboard queries            |
| Merge notification settings into UserPreference | Simpler MVP architecture                         |
| Use localDate strings                           | Avoid timezone-related calendar-date ambiguity   |
| Validate IANA timezones                         | Prevent unsupported timezone values              |
| Unique compound indexes                         | Enforce one plan/reflection per user per day     |
| Predefined activity categories                  | Consistent categorization and simpler validation |
| Store category slugs                            | Language-independent database values             |
| Validate activity schedules                     | Prevent contradictory recurrence configurations  |
| Validate activity progress and status           | Maintain consistent completion records           |
| Postpone cached progress summaries              | Avoid premature optimization                     |

## 9. Future Considerations

Not included in the initial MVP:

- Advanced notification delivery.
- Offline synchronization.
- Advanced analytics and cached summaries.
- AI-powered planning.
- Community and social features.
- Advanced Ramadan and Hijri calendar integrations.

These features must not compromise the integrity of the initial data model.

---

**Core principle: Consistency over perfection.**

Rafeeq should preserve users' historical activity records while allowing their future routines and goals to evolve.
