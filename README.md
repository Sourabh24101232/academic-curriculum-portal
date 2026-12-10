# Indian Institute of Information Technology Bhagalpur
## Curriculum & Syllabus Portal

An institutional academic platform built for **IIIT Bhagalpur** featuring a public curriculum explorer for students and a session-protected administrative management portal for faculty.

---

## 🏛️ Project Overview

The **Curriculum & Syllabus Portal** provides a centralized source of truth for academic course offerings, module-wise syllabi, credit structures, reference literature, and official syllabus PDFs across supported degree programmes (**BTech**, **MTech**, and **PhD**).

### Key Features

#### 1. Public Student Portal
- **Programme-First Browsing**: Students choose a degree programme (`BTech`, `MTech`, `PhD`) via the filter bar or quick-start gate to view matching curriculum offerings.
- **Structured Multi-Parametric Filtering**: Reactive dropdown filters for **Programme**, **Batch**, **Branch**, and **Semester** (individual semesters or `All Semesters`), with **no free-text search bar**.
- **Client-Side Filter Persistence**: Selected filters persist in browser `localStorage` (`iiitbh_student_filters`) via `useFilterHistory`, with standardized canonical batch formatting (`YYYY - YYYY`).
- **Deduplicated Curriculum Listing**: Courses shared across multiple branches are deduplicated by course code in the listing view, with elective courses marked by `*`.
- **Detailed Course Syllabus View**:
  - Course code badge, title, normalized batch, semester, and **L / T / P / C** credit breakdown.
  - Clean **Complete Syllabus — Module-wise** reader (`ModuleTable`) supporting multiline module sections and optional hours.
  - Structured **Text and Reference** books section.
- **Official Document Downloads**:
  - **Single Course PDF**: Streams the authentic faculty-uploaded PDF (`GET /api/courses/:id/pdf`) when available; PDFs are never generated dynamically.
  - **Bulk Syllabus Download**: Clicking **Download All Syllabus (PDF)** sequentially downloads available official PDFs for the filtered courses. The backend also provides a filtered ZIP archive endpoint (`GET /api/courses/download-all`) bundling authentic PDFs with a `README_SYLLABI.txt` audit manifest.

#### 2. Protected Faculty & Admin Portal
- **Single Admin Authentication**: Server-side session authentication (`POST /api/admin/login`, `logout`, `me`) with `Remember me` (30-day session extension), IP rate limiting (5 attempts per 15 minutes), and no public sign-up or password reset workflows.
- **Faculty Course Dashboard (`/faculty/courses`)**:
  - Full-width layout (no sidebar) with **Programme**, **Batch**, **Branch**, and **Semester** filters persisted across reloads (`iiitbh_faculty_filters` in `sessionStorage` and `localStorage`).
  - Deduplicated course rows by `courseCode`, with a red `*` indicator when a course does not yet have an official PDF uploaded.
  - Confirmation modal for deleting course offerings and cleaning up associated physical PDF files on disk.
- **Course Authoring & Multi-Offering Creation (`/faculty/courses/new`)**:
  - **Multi-Branch & Multi-Semester Selection**: Create offerings across multiple selected branches and semesters in a single atomic database transaction.
  - **Duplicate Offering Guard**: Blocks duplicate syllabus creation for the same `(courseCode + programme + batch)` combination (HTTP `409`).
  - **Strict Integer Credit Validation**: Enforces non-negative whole integers for `lecture`, `tutorial`, `practical`, and `credits` on both client and server.
  - **Single-Box Syllabus Editor & Live Syntax Check**: Supports multiline `Module <N>: <Heading>` sections (with optional hours in parentheses) and real-time sequential numbering feedback.
  - **Smart PDF Paste Spacing (`pasteSpacing.js`)**: Automatically restores word and punctuation spacing when syllabus or reference book text copied from PDFs is pasted without spaces.
- **Course Editing & Outdated-PDF Warning (`/faculty/courses/:id/edit`)**:
  - Updates course metadata, syllabus text, reference books, and replacement PDFs.
  - Automatically triggers an **Official PDF Outdated Warning** banner if syllabus text is modified while an older PDF remains attached; clears once a replacement PDF is uploaded.
- **Excel Bulk Import Engine (`/faculty/bulk-upload` & Modal)**:
  - **Official `.xlsx` Template Download**: Two-sheet workbook (`Syllabus Import Template` + `Instructions & ReadMe`) covering 13 columns: `course_code`, `course_name`, `programme`, `batch`, `branch`, `semester`, `course_type`, `lecture`, `tutorial`, `practical`, `credits`, `module_wise_syllabus`, and `reference_books`.
  - **Multi-Value Cell Expansion**: Supports comma-separated `batch`, `branch`, and `semester` values in a single row (expanding across all combinations) with automatic batch normalization (`YYYY - YYYY`).
  - **Two-Phase Dry-Run Preview & Transactional Commit**: Validates all rows, reports row-level errors, detects duplicates against MySQL and within the spreadsheet, and lets faculty choose duplicate handling (`SKIP` vs `UPDATE`) and error handling (`IMPORT_VALID_ONLY` vs `CANCEL_ON_ERROR`).

---

## 🛠️ Technology Stack

| Domain | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 5 | Component-driven SPA & build tooling |
| **Styling** | Tailwind CSS 3, Lucide React | Institutional Navy / Gold / Slate UI & icons |
| **Routing & HTTP** | React Router v6, Axios, `react-hot-toast` | Protected routes, API client with credentials, toast alerts |
| **Backend** | Node.js (ESM), Express 4 | REST API server |
| **Database & ORM** | MySQL, Prisma ORM (`@prisma/client`) | Relational schema, migrations, and transactional queries |
| **Authentication & Security** | `express-session`, `bcryptjs`, `helmet`, `cors` | Session cookies (`HttpOnly`, `SameSite=lax`), password hashing, security headers |
| **File Handling** | `multer`, `archiver`, SheetJS (`xlsx`) | In-memory PDF/Excel upload inspection, ZIP streaming, Excel template & parsing |

---

## 📁 Repository Structure

```text
Academic Curriculum Portal/
├── .gitignore
├── README.md
├── backend/
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma              # Admin, CourseOffering, CourseDocument models
│   │   ├── seed.js                    # Seeds default admin & sample courses with PDFs
│   │   └── migrations/                # Prisma MySQL migrations
│   └── src/
│       ├── app.js                     # Express middleware pipeline & route mounting
│       ├── server.js                  # HTTP server entry point & graceful shutdown
│       ├── config/
│       │   ├── constants.js           # Programmes, BTech batches/branches, semesters
│       │   ├── env.js                 # Environment variable loader & defaults
│       │   ├── prisma.js              # PrismaClient singleton
│       │   └── session.js             # express-session cookie configuration
│       ├── controllers/
│       │   ├── adminCourseController.js
│       │   ├── authController.js
│       │   ├── documentController.js
│       │   ├── excelController.js
│       │   └── publicCourseController.js
│       ├── middleware/
│       │   ├── authMiddleware.js      # requireAdmin session guard
│       │   ├── errorHandler.js        # Centralized JSON error handler
│       │   ├── rateLimiter.js         # IP-based login rate limiter
│       │   ├── uploadMiddleware.js    # Multer PDF upload + %PDF magic-byte check
│       │   └── validateCourse.js      # Course payload, integer credit & syllabus validation
│       ├── routes/
│       │   ├── adminRoutes.js
│       │   ├── authRoutes.js
│       │   ├── documentRoutes.js
│       │   └── publicRoutes.js
│       ├── services/
│       │   ├── excelService.js        # Template generation, dry-run preview & bulk commit
│       │   ├── storageService.js      # UUID filenames, SHA-256 checksums, path traversal guard
│       │   └── zipService.js          # Streaming ZIP packager + README_SYLLABI.txt manifest
│       └── utils/
│           ├── AppError.js
│           ├── batchNormalizer.js     # Canonical "YYYY - YYYY" normalizer & query variants
│           ├── moduleParser.js        # Single-box multiline module syllabus parser
│           └── __tests__/             # Backend Node assertion test suites
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx                    # Route tree & layout wrappers
        ├── index.css
        ├── main.jsx
        ├── assets/images/             # Institutional header & campus backdrop assets
        ├── components/
        │   ├── common/                # Header, Footer, TopBar, CampusBanner, Layouts, ProtectedRoute
        │   ├── faculty/               # FacultyCourseTable, SubjectForm, ExcelImportModal
        │   ├── student/               # FilterBar, CurriculumTable, ModuleTable
        │   └── __tests__/             # Frontend component & layout test scripts
        ├── context/
        │   └── AuthContext.jsx        # Session state & login/logout helpers
        ├── hooks/
        │   ├── useFilterHistory.js    # localStorage filter persistence hook
        │   └── __tests__/
        ├── pages/
        │   ├── faculty/               # LoginPage, ManageCoursesPage, AddSubjectPage, EditSubjectPage, BulkUploadPage
        │   └── student/               # CurriculumPage, CourseDetailsPage
        ├── services/
        │   ├── api.js                 # Axios client (publicApi, authApi, adminApi, checkHealth)
        │   └── __tests__/
        └── utils/
            ├── batchFormat.js         # Frontend batch formatting helpers
            └── pasteSpacing.js        # Clipboard paste spacing restoration for PDF text
```

---

## 🌐 Application Routes & API Endpoints

### Frontend Routes
- **Public Student Portal**: `/`, `/curriculum`, `/courses/:id`
- **Faculty Authentication**: `/login`, `/faculty/login` (dedicated login layout with no footer)
- **Protected Faculty Portal**: `/faculty/courses`, `/faculty/courses/new`, `/faculty/courses/:id/edit`, `/faculty/bulk-upload`

### Backend REST API (`/api`)
- **Health**: `GET /api/health`
- **Public Student APIs**:
  - `GET /api/programmes`
  - `GET /api/filters?programme=<programme>`
  - `GET /api/courses?programme=<programme>&batch=<batch>&branch=<branch>&semester=<semester>`
  - `GET /api/courses/:id`
  - `GET /api/courses/:id/pdf`
  - `GET /api/courses/download-all?programme=<programme>&batch=<batch>&branch=<branch>&semester=<semester>`
- **Faculty Auth APIs**:
  - `POST /api/admin/login` (rate-limited)
  - `POST /api/admin/logout`
  - `GET /api/admin/me`
- **Protected Faculty Course & Bulk Import APIs** (require authenticated session):
  - `GET /api/admin/courses`
  - `GET /api/admin/courses/:id`
  - `POST /api/admin/courses`
  - `PUT /api/admin/courses/:id`
  - `DELETE /api/admin/courses/:id`
  - `POST /api/admin/courses/:id/pdf`
  - `GET /api/admin/courses/template`
  - `POST /api/admin/courses/bulk-preview`
  - `POST /api/admin/courses/bulk-confirm`

---

## ⚙️ Local Setup & Configuration

### Prerequisites
- **Node.js** (v18+ recommended) & **npm**
- **MySQL** server instance

### 1. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` with the required environment variables:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/curriculum_portal"
SESSION_SECRET="replace_with_a_strong_secret"
SESSION_MAX_AGE_MS=86400000
UPLOAD_DIR="./uploads"
MAX_FILE_SIZE_BYTES=10485760
DEFAULT_ADMIN_EMAIL="admin@iiitbh.ac.in"
DEFAULT_ADMIN_PASSWORD="your_admin_password"
```

Run Prisma client generation, database migrations, and seed the admin account + sample courses:
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

Start the backend server:
```bash
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

Optionally configure `frontend/.env` if the backend runs on a non-default origin:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the Vite development server (runs on `http://localhost:3000` by default):
```bash
npm run dev
```

Build for production:
```bash
npm run build
```

---

## 🧪 Verification & Test Scripts

From `backend/`:
```bash
npm run test:unit
npm run test:public
npm run test:document
npm run test:zip
```

Additional backend verification suites in `backend/src/utils/__tests__/`:
- `batchNormalizer.test.js`
- `excelTemplate.test.js`
- `excelBulkPreview.test.js`
- `excelBulkConfirm.test.js`

---

## 🔒 Security & Data Integrity Highlights

- **Server-Side Sessions**: `express-session` (`iiitbh_session`) configured with `httpOnly: true`, `sameSite: 'lax'`, and `secure: true` in production.
- **Brute-Force Protection**: In-memory sliding-window rate limiter on `POST /api/admin/login` (5 attempts per 15 minutes per IP).
- **Magic-Byte PDF Verification**: Uploaded syllabus PDFs are validated in memory for authentic `%PDF` magic bytes and the 10 MB size limit before disk persistence.
- **Path Traversal & Checksum Protection**: `storageService` enforces root-directory containment, generates UUID filenames, and computes SHA-256 file checksums.
- **Atomic Transactions**: Multi-offering course creation and bulk Excel imports run inside Prisma `$transaction` blocks.

---

## 📄 License & Attribution

Internal Academic Project for **Indian Institute of Information Technology Bhagalpur**.  
All rights reserved © 2026.
