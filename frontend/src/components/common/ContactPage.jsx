import { MapPin, Phone, Clapperboard, Armchair } from "lucide-react";
import "./ContactPage.css";

const cinemas = [
  {
    name: "Cinema RIO Oulu",
    address: "Kauppurienkatu 45, 90100 Oulu, Finland",
    phone: "+358 8 5542 3890",
    phoneLink: "+358855423890",
    auditoriums: 2,
    seating: [
      { name: "Auditorium 1", capacity: 100 },
      { name: "Auditorium 2", capacity: 200 },
    ],
  },
  {
    name: "Cinema RIO Tampere",
    address: "Hämeenkatu 27, 33100 Tampere, Finland",
    phone: "+358 2 2641 7520",
    phoneLink: "+358226417520",
    auditoriums: 2,
    seating: [
      { name: "Auditorium 1", capacity: 100 },
      { name: "Auditorium 2", capacity: 200 },
    ],
  },
];

function ContactPage() {
  return (
    <main className="rio-contact-page">
      <div className="rio-contact-container">

        <header className="rio-contact-header">
          <h1>CONTACT US</h1>
          <p>
            Find the contact details for
            your nearest RIO cinema below.
          </p>
        </header>

        <section className="rio-contact-section">
          <h2>CONTACT YOUR CINEMA</h2> 
          <p className="rio-section-intro">
            For questions about screenings, tickets, bookings,
            or your cinema visit, please contact the cinema directly.
          </p>

          {cinemas.map((cinema) => (
            <article className="rio-cinema-contact" key={cinema.name}>
              <h3>{cinema.name}</h3>

              <div className="rio-contact-info-row">
                <MapPin size={19} />
                <div>
                  <strong>Address</strong>
                  <p>{cinema.address}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      cinema.address
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get directions
                  </a>
                </div>
              </div>

              <div className="rio-contact-info-row">
                <Phone size={19} />
                <div>
                  <strong>Phone</strong>
                  <a href={`tel:${cinema.phoneLink}`}>
                    {cinema.phone}
                  </a>
                </div>
              </div>

              <div className="rio-contact-info-row">
                <Clapperboard size={19} />
                <div>
                  <strong>Number of auditoriums</strong>
                  <p>{cinema.auditoriums} auditoriums</p>
                </div>
              </div>

              <div className="rio-cinema-seating">
                <div className="rio-contact-info-row">
                  <Armchair size={19} />
                  <div>
                    <strong>Seating capacity</strong>
                  </div>
                </div>

                <div className="rio-seating-list">
                  {cinema.seating.map((room) => (
                    <div className="rio-seating-row" key={room.name}>
                      <span>{room.name}</span>
                      <span>{room.capacity} seats</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </section>

        <section className="rio-contact-footer">
          <Clapperboard size={30} />
          <h2>SEE YOU AT RIO!</h2>
          <p>Thank you for choosing RIO Cinemas.</p>
        </section>

      </div>
    </main>
  );
}

export default ContactPage;
