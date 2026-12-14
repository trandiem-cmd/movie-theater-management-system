# RIO Cinema – Movie Theater Management System

A full-stack web application developed to support cinema operations at RIO Cinema in Oulu and Tampere, Finland.

## Overview

RIO Cinema is a movie theater management system designed to provide customers with a convenient movie-booking experience while giving staff and administrators tools to manage cinema operations.

Customers can browse movies, explore showtimes, select seats, make reservations and purchase tickets. Staff can manage bookings, handle counter payments and validate tickets. Administrators can manage movies, showtimes, theaters, seating arrangements, bookings and other cinema operations.

The application brings these features together in one integrated platform.

## Live Application

- **Frontend:** [Open RIO Cinema](https://rio-theater-frontend-aqg4hmbje5b4bagb.switzerlandnorth-01.azurewebsites.net/)
- **Backend API:** [Open Backend API](https://movie-theater-api-ehd3e4epgqeea6ab.switzerlandnorth-01.azurewebsites.net/api)

## Main Features

### Customer Features

- Browse movies and view movie details.
- Search and explore available showtimes.
- Watch movie trailers.
- View cinema information and seating layouts.
- Select seats and make reservations.
- Book tickets as a guest or registered customer.
- Complete online payments using Stripe.
- Use the available counter-payment option when eligible.
- Receive booking confirmations and tickets by email.
- Submit corporate and private screening booking requests.
- Receive age-restriction warnings for movies.

### Staff Features

- Access a dedicated staff dashboard.
- View and manage customer bookings.
- Handle counter payments.
- Validate tickets.
- Monitor booking information and reservation statuses.

### Administration Features

- Access an administration dashboard.
- Manage movies and movie information.
- Manage theaters, rooms and seating arrangements.
- Manage showtimes and schedules.
- Manage bookings and reservations.
- Manage corporate booking requests.
- View reports and statistics.
- Manage access through role-based permissions.

## Technology Stack

### Frontend
- React
- JavaScript
- Vite
- HTML and CSS

### Backend
- Node.js
- Express.js
- JavaScript
- REST API

### Database
- PostgreSQL
- Neon

### External Services
- TMDB API – Movie information and external movie data.
- Stripe – Online payment processing.
- Email service – Booking confirmations and ticket delivery.

### Deployment
- Microsoft Azure – Frontend and backend hosting.
- Neon – Cloud-hosted PostgreSQL database.

### Development and Collaboration
- Git and GitHub – Version control and collaboration.
- GitHub Projects – Task management and sprint planning.
- Figma – UI/UX design and prototyping.

## System Architecture

The application follows a frontend–backend architecture.

1. The React frontend provides the user interface.
2. The Node.js and Express backend handles application logic and API requests.
3. The PostgreSQL database hosted by Neon stores application data.
4. External services support movie information, payments and email delivery.

The frontend communicates with the backend through REST API endpoints, while the backend communicates with the database and external services.

## Project Documentation

The following documents are available in the repository's `documents` folder.

| Document | Description |
|---|---|
| [Requirements Specification](./documents/AWAP_Requirements_Specification_Template%20(2).pdf) | Project requirements and expected functionality. |
| [Test Scenarios](./documents/MTMS%20Test%20scenarios.pdf) | Test scenarios and application testing documentation. |
| [ER Diagram](./documents/Rio%20MTMS%20ER%20Diagram.pdf) | Database entities and relationships. |
| [Sprint Tasks](./documents/sprint%20tasks.pdf) | Sprint planning and development tasks. |

Additional project resources:

- [System Architecture Diagram](https://unioulu-my.sharepoint.com/:b:/r/personal/mjafarmo25_students_oamk_fi/_layouts/15/onedrive.aspx?id=%2Fpersonal%2Fmjafarmo25_students_oamk_fi%2FDocuments%2FAdvanced%20Web%20Applications%20Project%2FMTM%20System%20Architecture.pdf&parent=%2Fpersonal%2Fmjafarmo25_students_oamk_fi%2FDocuments%2FAdvanced%20Web%20Applications%20Project&share=cQrqc3RJ24PeQLWeHYgZ2EQbEgUDcQ1o-IWKphvtsiynIcHUwQ)
- [Project Presentation](https://unioulu-my.sharepoint.com/:p:/g/personal/mjafarmo25_students_oamk_fi/cQqDRtNoGaZ8TJZD6nyrbTcTEgUDxVNgImu-yFHya1QNc6pdow)

## Project Structure

The repository is organised into separate frontend and backend applications, along with project documentation.

```text
movie-theater-management-system/
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── app.js
│   │   └── server.js
│   ├── db/
│   └── package.json
│
├── documents/
│   ├── AWAP_Requirements_Specification_Template (2).pdf
│   ├── MTMS Test scenarios.pdf
│   ├── Rio MTMS ER Diagram.pdf
│   └── sprint tasks.pdf
│
└── README.md
```

## Running the Project Locally

### Prerequisites

Install the following tools:

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)
- [Visual Studio Code](https://code.visualstudio.com/)
- A PostgreSQL database, such as [Neon](https://neon.tech/)

### 1. Clone the Repository

```bash
git clone https://github.com/trandiem-cmd/movie-theater-management-system.git
cd movie-theater-management-system
```

### 2. Install and Run the Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite will display the local frontend address in the terminal.

### 3. Install and Run the Backend

Open a separate terminal:

```bash
cd backend
npm install
npm run start
```

### 4. Configure Environment Variables

Configure the required environment variables for the backend and frontend.

For example, the backend requires a database connection string:

```env
PORT=3001
DATABASE_URL=your-neon-postgresql-connection-string
```

The frontend may require an API base URL:

```env
VITE_API_BASE_URL=http://localhost:3001/api
```

Additional configuration may be required for external services such as Stripe, TMDB and the email service.

Use your own credentials and configuration values. Never commit passwords, API keys or database connection strings to GitHub.

## Testing

The application was tested throughout development using manual testing, API testing and test scenarios.

Testing covered key functionality, including:

- Movie browsing and showtime availability.
- Seat selection and reservations.
- Booking and payment processes.
- Customer, staff and administrator functionality.
- Ticket validation.
- Frontend and backend integration.
- Deployment and responsive layouts.

See the [Test Scenarios](./documents/MTMS%20Test%20scenarios.pdf) document for further details.

## Design

The application's visual identity uses a black, gold and red colour scheme inspired by the RIO Cinema brand.

The interface was designed to provide clear navigation, consistent layouts and a straightforward experience across customer, staff and administrator pages.

## Project Status

**Status: Completed**

The RIO Cinema Movie Theater Management System was developed as a full-stack team project. The completed application brings together customer booking functionality, staff operations and administrative tools in one integrated cinema management platform.

The project provided practical experience in frontend and backend development, database management, external service integration, testing, deployment and teamwork.

[Demo Video](https://youtu.be/Xcgf1VMFKqw)

## License

This project was developed as an academic team project. No open-source licence has been specified.
