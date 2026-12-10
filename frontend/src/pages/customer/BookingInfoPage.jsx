
import {
  Clapperboard,
  CalendarDays,
  Armchair,
  CreditCard,
  Ticket,
  CircleCheck,
  Info,
  UserRound,
  Clock,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./BookingInfoPage.css";

const bookingSteps = [
  {
    icon: Clapperboard,
    title: "Choose a Movie",
    description:
      "Browse the movies currently showing at RIO Cinema. Select the movie you would like to watch.",
  },
  {
    icon: CalendarDays,
    title: "Select Cinema and Showtime",
    description:
      "Choose your preferred cinema in Oulu or Tampere, then select an available date and showtime.",
  },
  {
    icon: Armchair,
    title: "Choose Your Seats",
    description:
      "View the seating layout, check seat availability and select your preferred seats.",
  },
  {
    icon: CreditCard,
    title: "Select Payment Method",
    description:
      "Choose online payment or Pay at Counter, depending on the options available for your booking.",
  },
  {
    icon: Ticket,
    title: "Confirm and Get Your Tickets",
    description:
      "Review your booking details and complete the process. Find your tickets in My Tickets or check your booking email.",
  },
];

function BookingInfoPage() {
  return (
    <main className="booking-info-page">
      <div className="booking-info-container">

        {/* Page heading */}
        <header className="booking-info-header">
          <div className="booking-info-brand">RIO CINEMA</div>
          <h1>Booking Info</h1>
          <p>
            Everything you need to know about booking movie tickets at RIO Cinema.
          </p>
        </header>

        {/* Booking steps */}
        <section className="booking-steps-section">
          <div className="booking-section-title">
            <h2>How to Book Tickets</h2>
            <span />
          </div>

          <p className="booking-section-intro">
            Booking your movie tickets is simple. Follow these five steps
            to choose your movie, reserve your seats and get ready for your visit.
          </p>

          <div className="booking-steps-list">
            {bookingSteps.map((step, index) => {
              const StepIcon = step.icon;

              return (
                <div className="booking-step" key={step.title}>
                  <div className="booking-step-number">{index + 1}</div>

                  <div className="booking-step-icon">
                    <StepIcon size={29} strokeWidth={1.7} />
                  </div>

                  <div className="booking-step-content">
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Payment options */}
        <section className="booking-payment-section">
          <div className="booking-section-title">
            <h2>Payment Options</h2>
            <span />
          </div>

          <p className="booking-section-intro">
            Choose the payment method that works best for you during the booking process.
          </p>

          <div className="booking-payment-item">
            <CircleCheck size={21} />
            <div>
              <h3>Pay Online</h3>
              <p>
                Complete your payment securely online during the booking process.
                Follow the payment instructions to finish your reservation.
              </p>
            </div>
          </div>

          <div className="booking-payment-item">
            <CircleCheck size={21} />
            <div>
              <h3>Pay at Counter</h3>
              <p>
                Reserve your seats online and pay at the cinema counter.
                Remember to complete your payment within the reservation period.
              </p>
            </div>
          </div>
        </section>

        {/* Good to know */}
        <section className="booking-good-section">
          <div className="booking-section-title">
            <h2>Good to Know</h2>
            <span />
          </div>

          <p className="booking-section-intro">
            A few things to remember before and after making your booking.
          </p>

          <div className="booking-good-item">
            <UserRound size={20} />
            <div>
              <h3>Guest or Customer Account</h3>
              <p>
                You can make a booking as a guest or sign in to your customer account.
              </p>
            </div>
          </div>

          <div className="booking-good-item">
            <Clock size={20} />
            <div>
              <h3>Temporary Seat Reservations</h3>
              <p>
                Selected seats are temporarily held during the booking process.
                If payment is not completed within the allowed time, the reservation expires.
              </p>
            </div>
          </div>

          <div className="booking-good-item">
            <Ticket size={20} />
            <div>
              <h3>Finding Your Tickets</h3>
              <p>
                You can check your bookings and tickets under My Tickets
                when using your customer account.
              </p>
            </div>
          </div>
        </section>

        {/* Help section */}
        <section className="booking-help">
          <div className="booking-help-icon">
            <Info size={24} />
          </div>

          <div className="booking-help-text">
            <h3>Need help with your booking?</h3>
            <p>
              Visit our Help & Support page for answers to common questions.
            </p>
          </div>

          <Link to="/help" className="booking-help-link">
            Help & Support <span>→</span>
          </Link>
        </section>

      </div>
    </main>
  );
}

export default BookingInfoPage;
