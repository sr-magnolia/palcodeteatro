# Palco

> 🇪🇸 [Leer en español](README.es.md)

A social network for theatre lovers, inspired by Letterboxd. Users can log, rate, review and discover plays in Mexico, the United States and the rest of the world, and connect with other audience members no matter where they saw the show.

---

## Stack

| Layer | Technology | AWS service |
|---|---|---|
| Frontend | Next.js + TypeScript, Tailwind CSS | Amplify Hosting (global CDN) |
| Backend | Next.js API Routes (serverless) | AWS Lambda via Amplify |
| Database | PostgreSQL + Prisma ORM | Amplify PostgreSQL (Aurora Serverless v2) |
| Authentication | Amplify Gen 3 (email + password) | `@aws-amplifygen3/backend-client-js` |
| File storage | AWS SDK v3 | Amplify Storage (S3) |
| CI/CD | Git-push deploy | Amplify Hosting pipelines |

> **Why Next.js over Express:** Amplify deploys Next.js natively. It detects the framework, builds the app and serves API Routes as Lambda functions with no extra configuration. Express would need a container or a manual Lambda setup.

---

## Getting started

```bash
npm install
npm run dev          # start the dev server
npm run build        # production build
npm test             # run the test suite
npm run lint         # lint src/
npm run db:migrate   # apply database migrations
npm run db:seed      # seed the database
npm run db:studio    # open Prisma Studio
```

Copy `.env.example` to `.env.local` and fill in the values before running the app.

---

## Features

### Play catalog

- Each play has a page with title, company, director, cast, genre (drama, comedy, musical, dance, opera…), country of origin, premiere year, synopsis and production photos
- Each play can have **multiple independent productions**: a Mexico City version, a Broadway one, a West End one, and so on, each with its own theatre, dates, company and cast
- Search and filters by genre, country, city, theatre, language, company and average rating
- Editorial sections by region: **Mexico**, **Broadway / Off-Broadway**, **West End** and **Rest of the world**

### Geography and regions

The platform organizes content into three geographic areas, each with its own identity:

**Mexico**
- Listings by city: Mexico City, Guadalajara, Monterrey and more
- Indexed national theatres (Bellas Artes, Insurgentes, Hidalgo, alternative venues…)
- Future integration with Ticketmaster MX and boletia.com

**United States**
- Broadway (Great White Way) and Off-Broadway circuit in New York
- National circuit (touring productions) with cities and dates
- Future integration with Telecharge and Broadway.com

**Rest of the world**
- West End (London), European theatres, Latin America outside Mexico and international tours
- Fields for the original language and the language of the production seen (useful for English-language plays seen from Mexico)

### User profile

- Sign-up / login with email or OAuth
- **User's home country** (Mexico, US or other) to personalize the default listings, without restricting what they can log
- **Interface language:** Spanish or English, configurable at any time from settings. It affects the whole UI, review templates and notifications
- **Preferred review language:** independent of the interface language. A user can run the app in English and write reviews in Spanish, or the other way around
- Theatre diary: a log of plays seen with date, city, theatre, seat section and a personal note
- When logging a show, the user enters the **country and city where they saw it**. A Mexican user can log a Broadway show from a trip to New York with the same flow as a play in Mexico City
- Rating from 0.5 to 5 stars
- Custom lists (e.g. "Broadway seen on trips", "Mexico City seasons", "West End to see")
- Wishlist of plays to see, organizable by region
- Stats: plays seen by country/city, favorite genres, most followed companies, countries visited through theatre

### Reviews and social activity

- Text reviews with an optional spoiler tag
- Each review is tied to a **specific production** (not just the play), so two reviews of *Sweeney Todd*, one of the Teatro Insurgentes production and one of Broadway, are comparable but distinguishable
- Region label visible on each review: 🇲🇽 Mexico · 🇺🇸 US · 🌍 International
- **Review language:** the user chooses the language they write in (Spanish or English), independent of the language of the play or production. A Broadway show can be reviewed in Spanish, and a Mexican play can be reviewed in English
- **Language filter on each production:** a production page lets you see all reviews or filter by language (ES / EN), so a Mexican user who went to Broadway can find Spanish-language reviews of that same show by other Spanish speakers
- **Language preference in the profile:** the user sets their preferred language once. The app shows reviews in that language by default, with an option to see all
- Likes and comments on other users' reviews
- Follow other users and see their activity in a feed
- Popular reviews and recent activity on each production page

#### Review structure

Each review has two parts: a rating by category and free text. Both are independently optional. A user can leave only the text, only the categories, or both.

**Rating by category**

Each category is scored from 1 to 5 stars. Leaving it empty means "no opinion" and does not affect that category's average or the production's overall rating:

| Category | What it evaluates |
|---|---|
| ✍ Text | Dramaturgy, script, adaptation or libretto |
| 🎭 Acting | The cast's overall performance |
| 🎬 Direction | Staging concept, pacing and coherence of the production |
| 🏛 Set design | Design of the space, props and visual elements |
| 👗 Costumes | Costume design and characterization |
| 💡 Lighting | Lighting design and use of light as a dramatic tool |
| 🔊 Sound | Sound design, music and microphone work |

- The **overall rating** (0.5–5 stars, already existing) remains a separate field and is the only one shown on catalog cards and rankings
- Categories produce independent averages shown on each production page, with a radar chart that displays the work's technical profile according to the community
- A user can filter a production's reviews by a highlighted category (e.g. "show only reviews that rated Lighting")

**Free text**

- Open field with no required structure
- Optional spoiler tag that collapses the text until the reader expands it
- Minimum of 0 characters: a review can exist with only categories and no text

**Role-based review templates** (optional, replace or complement free text):
- *Audience member:* "What moved you?" · "Would you see it again?" · "Who would you recommend it to?"
- *Actor / Artist:* "What did it teach you as a performer?" · "Which directing decision caught your attention?"
- *Producer:* "Which production decisions would you highlight?" · "What problem did they solve creatively?"
- Template questions are shown in the session's active language. The user answers in the language they chose for the review

#### Technical notes on reviews

- The `reviews` table stores the overall rating and the text. Categories live in a `review_categories` table with columns `category` (enum) and `score` (nullable smallint), where `NULL` means "no opinion"
- Category averages are computed excluding `NULL`, so a category with no votes does not pull the average down
- The radar chart is rendered on the frontend from community averages. It needs at least 3 ratings in a category to display (with fewer, it shows "not enough data yet")

### Discovery

- Home page personalized by the user's region, with popular plays this week, upcoming premieres and activity from people they follow
- **"Now showing"** tab with separate views for Mexico, Broadway and the rest of the world
- **"Traveling"** section: plays showing in cities outside the user's country, useful for planning a trip to New York or London
- Recommendations based on plays seen and rated, regardless of the country where they were seen
- Featured community lists

### Daily retention

The app gives users reasons to open it between shows, not only after going to the theatre:

- **On This Day:** a notification and profile card recalling shows the user saw on the same date in previous years
- **Question of the day:** a short, playful question tied to the catalog ("which play would you see tonight if you could?"), answered with one tap. Results are aggregated and visible to the community
- **Weekly streak:** a visible counter of consecutive weeks with at least one logged action (show seen, review, game completed). It resets if a week passes with no activity
- **Season count:** when following a company, the app shows how many plays of its current season the user has seen and how many are left

### Content management (admin)

- Panel to add and edit plays, productions, companies, theatres and people (directors, actors)
- Productions are created under an existing play and tied to a specific country, city and theatre
- Review moderation

### Onboarding

The activation flow guides new users through their first five minutes so the app doesn't feel empty:

1. **Language selection:** first screen, Spanish or English. It sets both the interface and the default review language, and both can be changed independently later
2. **Taste wizard:** choose favorite genres (musical, drama, dance…) and a main region. This personalizes the listings from the first visit
3. **Import history:** a free-form date field to log past plays in bulk, without forcing the user to remember exact details (theatre and seat section are optional in this mode)
4. **First log suggestion:** the app proposes three plays showing near the user's city to add as "want to see"
5. **Minimum viable profile:** until the user has logged 5 shows, the profile shows a progress indicator instead of empty stats

---

## Design

- Dark palette with a gold or garnet accent, evoking the atmosphere of a theatre
- Serif typography for titles and sans-serif for body text
- Play cards with a production image, title and average rating
- Responsive design with mobile as the priority
- Micro-interactions when logging a play or liking a review

### Shareable cards

The app generates static images ready to share outside the platform, with no need for a screenshot:

- **Year in review:** a Wrapped-style card with shows seen, countries, favorite genre and play of the year. It is generated every January and available all year on the profile
- **Signed playbill:** a visual card with the playbill cover, the name of the artist who signed it and the date of the show. The design imitates the look of a theatre programme
- **Game result:** a card for each completed identity game (e.g. "I would live in the world of *Into the Woods*")
- **Badge unlocked:** a celebration card when earning a new badge (Broadway Debut, Global Spectator…)
- All cards include the Palco logo and a QR code to the user's public profile. Formats are optimized for stories (9:16) and feed (1:1)

---

## Gamification

The platform includes five theatre identity games that the user completes on their profile. They are not generic quizzes: every answer is picked directly from the catalog, which produces real affinity data and makes the profile worth visiting and sharing.

---

### 1. 🎭 Your ideal cast: *"If you could pick any role"*

The user picks **one role from a play in the catalog** that they would perform if they could act. Only one, no changes.

- Shown on the profile as a featured card: the play's cover plus the character's name
- Generates a public ranking: "The 10 most wanted characters on Palco this week"
- Social variant: see which character each person you follow picked

**Data generated:** affinity by dramatic genre, character type (protagonist/antagonist/supporting), play and company

---

### 2. 🔁 The play you'd see a thousand times: *"You'd watch it again and again"*

A single play (any production in the catalog) that the user would watch without limit. It can be changed once a month.

- Appears on the profile with a public counter: "X people would pick this play a thousand times"
- The most picked plays climb a weekly community ranking
- When changed, the old choice stays in the user's history ("you used to pick *Hamilton*")

**Data generated:** the play with the highest perceived emotional value, which differs from the highest rated

---

### 3. 🏠 The play you'd live in: *"Its world would be yours"*

The user picks the play whose universe they would inhabit: the world of *Mamma Mia*, the Verona of *Romeo and Juliet*, 1920s Chicago.

- Optional follow-up question: "Would you be a lead or a supporting character?" This is a boolean with no free text
- Generates automatic groupings: "Other users who would live in the same universe"
- Comparison between friends: "You in *Cabaret*, the person you follow in *Into the Woods*"

**Data generated:** preference for setting, era and the emotional tone of the fictional world

---

### 4. ✂ Kill one, spare three: *"Kill, Spare, Spare, Spare"*

Four random plays from the catalog are shown (filtered to those the user has already seen). The user must **eliminate one** and keep the other three. They can play as many times as they like, and every round is new.

- Each game produces one "elimination" vote and three "spare" votes for those plays
- Public results table: the most eliminated and most spared plays in the community
- Duel mode: two users compare their choices in the same round

**Data generated:** comparative preferences between plays, useful for recommendations with relative ranking

---

### 5. 🌍 Your theatre passport: *"The stages you've been to (as an audience member)"*

This is a logging mechanic rather than a choice game. It activates automatically as the user adds shows from different countries and cities to their diary.

- Interactive visual map on the profile with the countries and cities where the user has seen theatre
- Badges unlocked by geographic milestones:
  - 🗽 **Broadway Debut:** first show logged in New York
  - 🎪 **Alternative Venue:** first show at an independent Mexican venue
  - 🌐 **Global Spectator:** shows logged in 3 different countries
  - 🔄 **Traveling Producer:** the same play seen in two different countries
  - 🏆 **Palco Veteran:** 50 shows logged in total
- Badges are visible on the profile and can be shared

**Data generated:** the user's theatre mobility, logging density by region, engagement with the travel module

---

### How the games fit into the profile

Each game has a card in the **"My theatre identity"** section of the public profile. The answers feed the recommendation engine: if two users share the same desired role, the same thousand-times play and the same universe, the platform suggests them to each other as "high theatre affinity".

---

## User roles

The platform has four account types. One user can combine roles (e.g. an actor who is also an audience member). Each role unlocks a set of actions and views that the others don't have.

---

### 👁 Audience member *(base role, every user has it)*

The core of the platform. Full access to all consumption and expression features.

**Exclusive or highlighted actions:**
- Diary of shows seen with date, country, city, theatre and seat section
- Ratings, reviews and custom lists
- Playbill collection with the cast of each night
- The five theatre identity games
- Theatre passport with map and badges
- Wishlist of plays to see, by region
- Follow actors, producers and other audience members

**Public profile shows:**
- Shows seen, average rating, featured reviews
- Theatre identity (completed games)
- Passport with countries visited
- Unlocked badges

---

### 🎭 Actor / Artist

A verified account linked to a person in the catalog. An admin grants verification after confirming identity.

**Exclusive actions:**
- **Audience panel:** see how many unique audience members have logged shows they took part in, by production and city
- **"My most frequent fans":** a list of audience members who have seen them most often across different shows (with the audience member's consent, via a privacy setting)
- **Audience recognition:** can send a public thank-you, an exclusive badge or a direct message to the audience member who has seen them the most. The moment of recognition between artist and audience is the platform's central emotional differentiator
- **Review wall:** see all reviews of productions they took part in, filtered by production or date
- **Career stats:** cities where they have performed according to the community's logs, total audience members accumulated on Palco, best received plays
- **Reply to reviews:** can leave one public reply on reviews of plays they took part in (one per review, no later edits)
- **Announce activity:** can post upcoming shows, open auditions or new projects on their profile

**Public profile shows:**
- Production credits linked to the catalog
- Audience stats on Palco (unique audience members, cities)
- Featured reviews of their plays

---

### 🏭 Producer / Company

A verified account linked to a company or production house in the catalog.

**Exclusive actions:**
- **Manage own productions:** create and edit the pages for their productions (sensitive data such as dates and prices is subject to admin approval)
- **Production dashboard:** metrics for each play: audience members registered on Palco, average rating, reviews per week, cities with the most interest
- **Attendance campaigns:** create challenges or incentives for audience members:
  - *Return challenge:* "Come back before closing and unlock an exclusive badge"
  - *Group check-in:* "If 5 friends log the same show together, everyone gets a digital reward"
  - *Opening-night critic:* a special badge for the first N audience members who log and review the play
  - *Season marathon:* a badge for whoever sees every play in the company's season
- **Publish news and announcements** on the production page: cast changes, season extensions, discounts
- **Reply to reviews** on behalf of the company (one per review)
- **Export engagement data** (CSV): audience by date, ratings, cities of origin of the audience

**Public profile shows:**
- The company's current and past listings
- Average rating across all its productions
- Active campaigns with their conditions

---

### 🛡 Admin

Full control of the platform. Not combinable with the other roles in production.

**Exclusive actions:**
- Verify and approve Actor and Producer accounts
- Create, edit and delete any play, production, theatre, company or person in the catalog
- Moderate reviews and comments (hide, delete, mark as spoiler)
- Manage producer campaigns (approve, pause, end early)
- View global platform metrics: new sign-ups, shows logged by region, most active plays
- Manage gamification badges and rewards
- Assign and revoke roles for any user

---

### Permissions matrix

| Action | Audience | Actor | Producer | Admin |
|---|:---:|:---:|:---:|:---:|
| Log a show seen | ✅ | ✅ | ✅ | ✅ |
| Write a review | ✅ | ✅ | ✅ | ✅ |
| Theatre identity games | ✅ | ✅ | ✅ | — |
| See who has watched them live | — | ✅ | — | ✅ |
| Create an attendance campaign | — | — | ✅ | ✅ |
| Production dashboard | — | — | ✅ | ✅ |
| Reply to reviews of their plays | — | ✅ | ✅ | ✅ |
| Announce upcoming shows | — | ✅ | ✅ | ✅ |
| Edit the global catalog | — | — | — | ✅ |
| Moderate content | — | — | — | ✅ |
| Verify accounts | — | — | — | ✅ |
| Export audience data | — | — | ✅ | ✅ |

---

### Technical notes on roles

- Roles are stored in a `user_roles` table with a many-to-many relationship, which allows combinations (audience member + actor)
- API Routes validate the role before exposing each endpoint
- Actor and Producer verification is a two-step flow: user request → admin review and approval → verified role recorded in `user_roles`
- The privacy setting **"Allow actors to see that I've watched them"** is opt-in in the audience member's settings and is off by default

### Technical notes on internationalization (i18n)

- The interface uses **next-intl** to manage ES/EN translations as message files per locale (`/messages/es.json`, `/messages/en.json`)
- The active locale is stored in the user's profile in the database and synced with a session cookie. Unauthenticated users get the locale detected from the `Accept-Language` header
- Each review stores a `review_language` field (`es` | `en`) independent of the locale of the user who wrote it
- Catalog play pages have duplicated text fields per language: `title_es`, `title_en`, `synopsis_es`, `synopsis_en`. If a field in the active language is empty, the other language is shown with a discreet label ("Title in English not available")
- Role-based review templates are also defined in both languages inside the message files

---

## How Palco differs from Letterboxd

- Support for plays with **multiple productions** (the same play in different countries, theatres and years)
- The diary records **where the user saw the show** (country + city + theatre), not just which play they saw. A trip to Broadway is documented the same way as a night at the Insurgentes
- A **seat section** field in the log (orchestra, balcony, gallery, optional row and seat number)
- **Play text, direction and production** are separate entities in the database
- Editorial content differentiated by region: Mexico, Broadway / Off-Broadway and rest of the world
- **"Traveling"** section to discover what is showing in the city the user is about to visit
- **Role system** (audience member, actor, producer) with its own actions and dashboards per account type
- **Attendance campaigns** created by producers to encourage people to return to the theatre
- **Direct recognition** from the artist to the audience member who has followed them live the most
- **Shareable cards** outside the app: Wrapped-style year in review, signed playbills and identity game results for Instagram and WhatsApp
- **Active onboarding** with a taste wizard and history import so the profile doesn't start empty
- **Daily retention loop** with On This Day, question of the day and weekly streak, so people use the app between shows and not only after going to the theatre
- **Bilingual reviews** with a language independent of the play's region. A Mexican user can review Broadway in Spanish and find Spanish-language reviews of that same show by other Spanish speakers
- **Structured reviews by category** (text, acting, direction, set design, costumes, lighting, sound) with an independent rating per aspect and a "no opinion" option that excludes the category from the average. This gives more technical information than any free-text review
- Future integration with ticketing APIs: Ticketmaster MX, boletia.com, Telecharge (Broadway) and See Tickets (West End)
