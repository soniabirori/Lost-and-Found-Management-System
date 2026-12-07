# Lost & Found: Diagrams

## 1. Use case diagram
Who uses the system and what each of them can do.

```mermaid
flowchart LR
  visitor([Visitor])
  member([Member])
  moderator([Moderator])

  subgraph System[Lost & Found System]
    UC1((Browse and search items))
    UC2((View item details))
    UC3((Report lost or found item))
    UC4((Create account))
    UC5((Sign in))
    UC6((Upload photo))
    UC7((Contact owner or finder))
    UC8((Reply to messages))
    UC9((Mark item as returned))
    UC10((Edit or delete own report))
    UC11((Change theme and text size))
    UC12((Turn on two-step verification))
    UC13((Remove reports and deactivate users))
    UC14((View activity log))
  end

  visitor --- UC1 & UC2 & UC3 & UC4 & UC11
  member --- UC1 & UC3 & UC5 & UC7 & UC8 & UC9 & UC10 & UC11 & UC12
  moderator --- UC5 & UC13 & UC14
  UC3 -. includes .-> UC6
  UC3 -. visitor creates account in the same step .-> UC4
```

## 2. Data flow diagram (level 1)
How data moves between the users, the processes and the data stores.

```mermaid
flowchart LR
  U[User]
  M[Moderator]
  D1[(Items)]
  D2[(Users)]
  D3[(Messages)]
  D4[(Photo storage)]
  D5[(Activity log)]

  U -->|item details + photo| P1(1. Report item)
  P1 -->|item record| D1
  P1 -->|photo file| D4

  U -->|search words and filters| P2(2. Search items)
  D1 -->|matching items| P2
  P2 -->|item list| U

  U -->|email, password, code| P3(3. Authenticate)
  D2 -->|password hash, MFA secret| P3
  P3 -->|access token + secure cookie| U
  P3 -->|sign-in event| D5

  U -->|message text| P4(4. Messaging)
  P4 -->|new message| D3
  D3 -->|conversations| P4
  P4 -->|inbox| U

  U -->|status change, edits| P5(5. Manage own reports)
  P5 -->|updated item| D1

  M -->|moderation actions| P6(6. Moderate)
  P6 -->|removed reports| D1
  P6 -->|deactivated users| D2
  D5 -->|activity| P6
```

## 3. System architecture

```mermaid
flowchart LR
  subgraph Browser
    R[React app<br/>pages, menu, themes]
  end
  subgraph Server[ASP.NET Core Web API]
    MW[Security pipeline<br/>HTTPS, headers, rate limit,<br/>JWT authentication]
    C[Controllers<br/>Auth, Items, Messages, Home, Manage]
    S[Services<br/>passwords, MFA, tokens,<br/>photos, audit log, cache]
    EF[Entity Framework Core]
  end
  DB[(SQL Server<br/>LostAndFoundV2DB)]
  FS[(wwwroot/uploads<br/>photos)]

  R -->|HTTPS + JSON| MW --> C --> S --> EF --> DB
  S --> FS
  C -->|JSON answer| R
```

## 4. Sign-in sequence

```mermaid
sequenceDiagram
  participant B as Browser (React)
  participant A as Web API
  participant DB as SQL Server

  B->>A: POST /api/auth/login (email, password)
  A->>DB: find user by email
  DB-->>A: user + password hash
  A->>A: check PBKDF2 hash (5 failures = 15 min lock)
  alt Two-step verification is on
    A-->>B: mfaRequired = true
    B->>A: POST /api/auth/login (+ 6-digit code)
    A->>A: check authenticator code
  end
  A->>DB: save refresh-token hash + activity log
  A-->>B: access token (15 min) + secure HttpOnly cookie (7 days)
  B->>A: GET /api/items/mine (Authorization: Bearer token)
  A-->>B: the user's items
```

## 5. Database (entity relationship diagram)

```mermaid
erDiagram
  USERS ||--o{ ITEMS : reports
  ITEMS ||--o{ MESSAGES : "is about"
  USERS ||--o{ MESSAGES : sends
  USERS ||--o{ MESSAGES : receives
  USERS ||--o{ REFRESH_TOKENS : has

  USERS {
    int Id PK
    string FullName
    string Email UK
    string Phone
    string PasswordHash
    int AccessLevel
    bool MfaEnabled
    bool IsActive
    string Theme
    int TextScale
    datetime CreatedAt
  }
  ITEMS {
    int Id PK
    int UserId FK
    string Type "Lost or Found"
    string Title
    string Description
    string Category
    string Location
    date EventDate
    string PhotoPath
    string Status "Open or Returned"
    datetime CreatedAt
  }
  MESSAGES {
    int Id PK
    int ItemId FK
    int SenderId FK
    int ReceiverId FK
    string Body
    datetime SentAt
    datetime ReadAt
  }
  REFRESH_TOKENS {
    int Id PK
    int UserId FK
    string TokenHash
    datetime ExpiresAt
    datetime RevokedAt
  }
  AUDIT_LOGS {
    int Id PK
    int UserId
    string Action
    string Details
    string IpAddress
    datetime CreatedAt
  }
```
