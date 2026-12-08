
import { useEffect, useMemo, useState } from "react";
import {
  Ticket,
  UsersRound,
  Clapperboard,
  Headset,
  MapPin,
  Send,
  Search,
  CalendarDays,
  Clock3,
  Film,
  Building2,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

import {
  getMovies,
  getMovieShowtimes,
  createCorporateBooking,
} from "../../api";

import heroImage from "../../assets/Rio-theater-banner.png";
import ouluImage from "../../assets/oulu-theater-2.jpg";
import tampereImage from "../../assets/tampere-theater-1.jpg";

import "./CorporateBookingsPage.css";

function getResponseData(response) {
  return response?.data ?? response;
}

function formatDateTime(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-GB", {
    timeZone: "Europe/Helsinki",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatTime(date) {
  if (!date) return "—";

  return new Date(date).toLocaleTimeString("en-GB", {
    timeZone: "Europe/Helsinki",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CorporateBookingsPage() {
  const [formData, setFormData] = useState({
    eventType: "",
    location: "",
    attendees: "",
    preferredDate: "",
    startTime: "",
    duration: "",
    fullName: "",
    companyName: "",
    email: "",
    phone: "",
    message: "",
  });

  const [movies, setMovies] = useState([]);
  const [showtimes, setShowtimes] = useState([]);

  const [movieSearch, setMovieSearch] = useState("");
  const [selectedMovie, setSelectedMovie] = useState("");
  const [selectedShowtime, setSelectedShowtime] = useState("");

  const [moviesLoading, setMoviesLoading] = useState(true);
  const [showtimesLoading, setShowtimesLoading] = useState(false);

  const [movieError, setMovieError] = useState("");
  const [showtimeError, setShowtimeError] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  // Load movies when the page opens.
  useEffect(() => {
    let cancelled = false;

    async function loadMovies() {
      try {
        setMoviesLoading(true);
        setMovieError("");

        const response = await getMovies();
        const data = getResponseData(response);

        if (!cancelled) {
          setMovies(
            Array.isArray(data?.items) ? data.items : []
          );
        }
      } catch (error) {
        if (!cancelled) {
          setMovieError(
            error.message || "Could not load movies."
          );
        }
      } finally {
        if (!cancelled) {
          setMoviesLoading(false);
        }
      }
    }

    loadMovies();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load showtimes when a movie is selected.
  useEffect(() => {
    let cancelled = false;

    async function loadShowtimes() {
      if (!selectedMovie) {
        setShowtimes([]);
        setSelectedShowtime("");
        return;
      }

      try {
        setShowtimesLoading(true);
        setShowtimeError("");
        setShowtimes([]);
        setSelectedShowtime("");

        const response = await getMovieShowtimes(selectedMovie);
        const data = getResponseData(response);

        if (!cancelled) {
          setShowtimes(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          setShowtimeError(
            error.message || "Could not load showtimes."
          );
        }
      } finally {
        if (!cancelled) {
          setShowtimesLoading(false);
        }
      }
    }

    loadShowtimes();

    return () => {
      cancelled = true;
    };
  }, [selectedMovie]);

  const filteredMovies = useMemo(() => {
    const search = movieSearch.trim().toLowerCase();

    return movies.filter((movie) => {
      const title = movie.title || "";
      const matchesSearch = title.toLowerCase().includes(search);

      const isAvailable =
        movie.status === "now_showing" ||
        movie.status === "now showing" ||
        movie.status === "active" ||
        !movie.status;

      return matchesSearch && isAvailable;
    });
  }, [movies, movieSearch]);

  // Show only future scheduled showtimes at the selected cinema.
  const availableShowtimes = useMemo(() => {
    if (!formData.location) return [];

    const now = new Date();

    return showtimes
      .filter((showtime) => {
        const matchesLocation =
          (showtime.city || "").toLowerCase() ===
          formData.location.toLowerCase();

        const isScheduled =
          !showtime.status || showtime.status === "scheduled";

        const isFuture =
          showtime.start_time &&
          new Date(showtime.start_time) > now;

        return matchesLocation && isScheduled && isFuture;
      })
      .sort(
        (a, b) =>
          new Date(a.start_time) - new Date(b.start_time)
      );
  }, [showtimes, formData.location]);

  const selectedShowtimeDetails = availableShowtimes.find(
    (showtime) =>
      String(showtime.showtime_id) === String(selectedShowtime)
  );

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSubmitError("");
    setSubmitSuccess("");

    if (name === "location") {
      setSelectedShowtime("");
    }
  };

  const handleMovieChange = (event) => {
    setSelectedMovie(event.target.value);
    setSelectedShowtime("");
    setSubmitError("");
    setSubmitSuccess("");
  };

  const handleShowtimeChange = (event) => {
    setSelectedShowtime(event.target.value);
    setSubmitError("");
    setSubmitSuccess("");
  };

  // Submit the corporate booking request.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setIsSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");

    try {
      const bookingData = {
        contactName: formData.fullName,
        companyName: formData.companyName,
        email: formData.email,
        phone: formData.phone,
        location: formData.location,
        eventType: formData.eventType,
        attendees: formData.attendees,
        preferredDate: formData.preferredDate,
        startTime: formData.startTime,
        duration: formData.duration,
        movieId: selectedMovie || null,
        showtimeId: selectedShowtime || null,
        message: formData.message,
      };

      const response = await createCorporateBooking(bookingData);

      setSubmitSuccess(
        response.message ||
          "Your corporate booking request was submitted successfully!"
      );

      // Clear the form after successful submission.
      setFormData({
        eventType: "",
        location: "",
        attendees: "",
        preferredDate: "",
        startTime: "",
        duration: "",
        fullName: "",
        companyName: "",
        email: "",
        phone: "",
        message: "",
      });

      setSelectedMovie("");
      setSelectedShowtime("");
      setMovieSearch("");
    } catch (error) {
      setSubmitError(
        error.message ||
          "Failed to submit your corporate booking request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

 const today = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})
  .formatToParts(new Date())
  .reduce((values, part) => {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
    return values;
  }, {});

const minimumDate = `${today.year}-${today.month}-${today.day}`;

  return (
    <main className="corporate-page">
      {/* HERO */}
      <section className="corporate-hero">
        <img
          className="corporate-hero-image"
          src={heroImage}
          alt="Cinema seats at RIO Cinema"
        />

        <div className="corporate-hero-overlay"></div>

        <div className="corporate-hero-content">
          <span className="corporate-hero-label">
            CORPORATE EXPERIENCES AT RIO
          </span>

          <h1>
            Make Your Next
            <span> Event Unforgettable.</span>
          </h1>

          <p>
            Bring your team, clients or guests together for a unique
            cinema experience. From private screenings to company
            events, let's make it special.
          </p>

          <div className="corporate-hero-actions">
            <a
              href="#corporate-inquiry"
              className="corporate-hero-button"
            >
              Plan Your Event
              <ArrowRight size={17} />
            </a>

            <a
              href="#corporate-cinemas"
              className="corporate-hero-secondary"
            >
              Explore Our Cinemas
            </a>
          </div>
        </div>
      </section>

      {/* THE RIO EXPERIENCE */}
     <section
  className="corporate-services"
  id="corporate-services"
>
        <div className="corporate-section-inner">
          <div className="corporate-section-heading">
            <span className="corporate-eyebrow">
              THE RIO EXPERIENCE
            </span>

            <h2>More Than Just a Movie.</h2>

            <p className="corporate-section-description">
              Give your next gathering a different atmosphere.
              Whether you're celebrating, presenting or bringing
              your team together, RIO Cinema offers a setting
              worth remembering.
            </p>
          </div>

          <div className="corporate-benefits">
            <article className="corporate-benefit">
              <div className="corporate-benefit-icon-wrap">
                <Ticket className="corporate-benefit-icon" />
              </div>

              <h3>Private Screenings</h3>

              <p>
                Enjoy a movie experience with your team,
                clients or invited guests.
              </p>
            </article>

            <article className="corporate-benefit">
              <div className="corporate-benefit-icon-wrap">
                <UsersRound className="corporate-benefit-icon" />
              </div>

              <h3>Group Experiences</h3>

              <p>
                Bring your colleagues together for a shared
                cinema experience and create a memorable event
                at RIO Cinema.
              </p>
            </article>

            <article className="corporate-benefit">
              <div className="corporate-benefit-icon-wrap">
                <Clapperboard className="corporate-benefit-icon" />
              </div>

              <h3>Flexible Events</h3>

              <p>
                Explore possibilities for company events,
                presentations and special occasions.
              </p>
            </article>

            <article className="corporate-benefit">
              <div className="corporate-benefit-icon-wrap">
                <Headset className="corporate-benefit-icon" />
              </div>

              <h3>Personal Support</h3>

              <p>
                Our team can help you discuss your
                requirements and event arrangements.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="corporate-process">
        <div className="corporate-section-inner">
          <div className="corporate-section-heading">
            <span className="corporate-eyebrow">
              SIMPLE & STRAIGHTFORWARD
            </span>

            <h2>How It Works</h2>

            <p className="corporate-section-description">
              Planning your corporate cinema experience
              starts with just a few simple steps.
            </p>
          </div>

          <div className="corporate-process-grid">
            <article className="corporate-process-step">
              <span className="corporate-process-number">01</span>

              <h3>Tell Us Your Plans</h3>

              <p>
                Share your event type, group size
                and preferred cinema.
              </p>
            </article>

            <article className="corporate-process-step">
              <span className="corporate-process-number">02</span>

              <h3>Discuss the Details</h3>

              <p>
                Our team can discuss suitable dates,
                movies and available arrangements.
              </p>
            </article>

            <article className="corporate-process-step">
              <span className="corporate-process-number">03</span>

              <h3>Plan Your Experience</h3>

              <p>
                Finalise the arrangements with our team
                before your event is confirmed.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* CINEMA LOCATIONS */}
      <section
        className="corporate-cinemas"
        id="corporate-cinemas"
      >
        <div className="corporate-section-inner">
          <div className="corporate-section-heading">
            <span className="corporate-eyebrow">
              FIND YOUR RIO
            </span>

            <h2>Our Cinema Locations</h2>

            <p className="corporate-section-description">
              Choose the location that works best for
              your company and your guests.
            </p>
          </div>

          <div className="corporate-location-list">
            <article className="corporate-location-card">
              <div className="corporate-location-image-wrap">
                <img
                  className="corporate-location-image"
                  src={ouluImage}
                  alt="RIO Cinema Oulu auditorium"
                />

                <span className="corporate-location-tag">
                  OULU
                </span>
              </div>

              <div className="corporate-location-info">
                <h3>RIO Cinema Oulu</h3>

                <p>
                  Bring your colleagues, customers or guests
                  together for a memorable cinema experience
                  in Oulu.
                </p>

                <a
                  href="#corporate-inquiry"
                  className="corporate-location-link"
                  onClick={() =>
                    setFormData((previous) => ({
                      ...previous,
                      location: "Oulu",
                    }))
                  }
                >
                  Plan an event in Oulu
                  <ArrowRight size={16} />
                </a>
              </div>
            </article>

            <article className="corporate-location-card">
              <div className="corporate-location-image-wrap">
                <img
                  className="corporate-location-image"
                  src={tampereImage}
                  alt="RIO Cinema Tampere auditorium"
                />

                <span className="corporate-location-tag">
                  TAMPERE
                </span>
              </div>

              <div className="corporate-location-info">
                <h3>RIO Cinema Tampere</h3>

                <p>
                  Create a different kind of gathering
                  for your team, business partners or
                  special guests in Tampere.
                </p>

                <a
                  href="#corporate-inquiry"
                  className="corporate-location-link"
                  onClick={() =>
                    setFormData((previous) => ({
                      ...previous,
                      location: "Tampere",
                    }))
                  }
                >
                  Plan an event in Tampere
                  <ArrowRight size={16} />
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* CORPORATE INQUIRY */}
      <section
        className="corporate-inquiry"
        id="corporate-inquiry"
      >
        <div className="corporate-section-inner">
          <div className="corporate-inquiry-heading">
            <span className="corporate-eyebrow">
              LET'S PLAN SOMETHING SPECIAL
            </span>

            <h2>Tell Us About Your Event</h2>

            <p>
              Share your event details below. Our team can
              discuss the possibilities and arrangements with you.
            </p>
          </div>

          <form
            className="corporate-form"
            onSubmit={handleSubmit}
          >
            {/* CONTACT INFORMATION */}
            <div className="corporate-form-section">
              <div className="corporate-form-section-heading">
                <Building2 size={20} />

                <div>
                  <h3>Contact Information</h3>
                  <p>Who should we contact about this event?</p>
                </div>
              </div>

              <div className="corporate-form-grid">
                <label>
                  Your Name *
                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="Enter your name"
                    required
                  />
                </label>

                <label>
                  Company / Organization *
                  <input
                    type="text"
                    name="companyName"
                    value={formData.companyName}
                    onChange={handleChange}
                    placeholder="Enter company name"
                    required
                  />
                </label>

                <label>
                  Email Address *
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@company.com"
                    required
                  />
                </label>

                <label>
                  Phone Number
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                  />
                </label>
              </div>
            </div>

            {/* EVENT DETAILS */}
            <div className="corporate-form-section">
              <div className="corporate-form-section-heading">
                <CalendarDays size={20} />

                <div>
                  <h3>Event Details</h3>
                  <p>Tell us what you are planning.</p>
                </div>
              </div>

              <div className="corporate-form-grid">
                <label>
                  Preferred Cinema *
                  <select
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select location</option>
                    <option value="Oulu">RIO Cinema Oulu</option>
                    <option value="Tampere">RIO Cinema Tampere</option>
                  </select>
                </label>

                <label>
                  Event Type *
                  <select
                    name="eventType"
                    value={formData.eventType}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select event type</option>
                    <option value="Private screening">
                      Private screening
                    </option>
                    <option value="Company event">
                      Company event
                    </option>
                    <option value="Meeting">Meeting</option>
                    <option value="Seminar">Seminar</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label>
                  Number of Guests *
                  <input
                    type="number"
                    name="attendees"
                    min="1"
                    value={formData.attendees}
                    onChange={handleChange}
                    placeholder="e.g. 50"
                    required
                  />
                </label>

                <label>
                  Preferred Date *
                  <input
                    type="date"
                    name="preferredDate"
                    value={formData.preferredDate}
                    onChange={handleChange}
                    min={minimumDate}
                    required
                  />
                </label>
<label>
  Preferred Start Time
  <input
    type="time"
    name="startTime"
    value={formData.startTime}
    onChange={handleChange}
  />
</label>

                <label>
                  Estimated Duration
                  <input
                    type="text"
                    name="duration"
                    value={formData.duration}
                    onChange={handleChange}
                    placeholder="e.g. 2 hours"
                  />
                </label>
              </div>
            </div>

            {/* MOVIE AND SHOWTIME */}
            <div className="corporate-form-section">
              <div className="corporate-form-section-heading">
                <Film size={20} />

                <div>
                  <h3>Movie & Showtime Preferences</h3>
                  <p>
                    Choose a movie and an existing showtime if
                    one suits your event.
                  </p>
                </div>
              </div>

              <div className="corporate-movie-search">
                <label htmlFor="corporate-movie-search">
                  Search Movies
                </label>

                <div className="corporate-search-input">
                  <Search size={17} />

                  <input
                    id="corporate-movie-search"
                    type="search"
                    value={movieSearch}
                    onChange={(event) =>
                      setMovieSearch(event.target.value)
                    }
                    placeholder="Search for a movie..."
                  />
                </div>
              </div>

              <div className="corporate-form-grid">
                <label>
                  Preferred Movie
                  <select
                    value={selectedMovie}
                    onChange={handleMovieChange}
                    disabled={moviesLoading || movies.length === 0}
                  >
                    <option value="">
                      {moviesLoading
                        ? "Loading movies..."
                        : "Select a movie (optional)"}
                    </option>

                    {filteredMovies.map((movie) => (
                      <option
                        key={movie.movie_id}
                        value={movie.movie_id}
                      >
                        {movie.title}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedMovie && (
                  <label>
                    Preferred Existing Showtime
                    <select
                      value={selectedShowtime}
                      onChange={handleShowtimeChange}
                      disabled={
                        !formData.location ||
                        showtimesLoading ||
                        availableShowtimes.length === 0
                      }
                    >
                      <option value="">
                        {!formData.location
                          ? "Select a cinema first"
                          : showtimesLoading
                            ? "Loading showtimes..."
                            : availableShowtimes.length === 0
                              ? "No available showtimes"
                              : "Select a showtime (optional)"}
                      </option>

                      {availableShowtimes.map((showtime) => (
                        <option
                          key={showtime.showtime_id}
                          value={showtime.showtime_id}
                        >
                          {formatDateTime(showtime.start_time)}
                          {" — "}
                          {showtime.theater_name}
                          {" — "}
                          {showtime.room_name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {movieError && (
                <p className="corporate-inline-error">
                  {movieError}
                </p>
              )}

              {!moviesLoading &&
                !movieError &&
                selectedMovie === "" &&
                filteredMovies.length === 0 && (
                  <p className="corporate-form-help">
                    No matching movies found. Try another search
                    or leave the movie preference empty.
                  </p>
                )}

              {showtimeError && (
                <p className="corporate-inline-error">
                  {showtimeError}
                </p>
              )}

              {selectedMovie && !formData.location && (
                <p className="corporate-form-help">
                  Select Oulu or Tampere above to see showtimes
                  at that cinema.
                </p>
              )}

              {selectedMovie &&
                formData.location &&
                !showtimesLoading &&
                !showtimeError &&
                availableShowtimes.length === 0 && (
                  <p className="corporate-form-help">
                    There are currently no upcoming scheduled
                    showtimes for this movie at {formData.location}.
                    You can still send your movie preference to our team.
                  </p>
                )}

              {selectedShowtimeDetails && (
                <div className="corporate-selected-showtime">
                  <strong>Preferred Showtime Selected</strong>

                  <p>
                    <CalendarDays size={14} />
                    {formatDateTime(
                      selectedShowtimeDetails.start_time
                    )}
                  </p>

                  <p>
                    <Clock3 size={14} />
                    Doors open:{" "}
                    {formatTime(
                      selectedShowtimeDetails.door_open_time
                    )}
                  </p>

                  <p>
                    <MapPin size={14} />
                    {selectedShowtimeDetails.theater_name}
                    {" — "}
                    {selectedShowtimeDetails.room_name}
                  </p>
                </div>
              )}

              <p className="corporate-form-help">
                Movie and showtime choices are preferences only.
                They do not reserve a screening or guarantee availability.
              </p>
            </div>

            {/* ADDITIONAL MESSAGE */}
            <div className="corporate-form-section">
              <label className="corporate-message-label">
                Additional Message
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Tell us about any special requests or details..."
                  rows="4"
                />
              </label>
            </div>

            {/* SUBMISSION */}
            {submitError && (
              <p className="corporate-inline-error" role="alert">
                {submitError}
              </p>
            )}

            {submitSuccess && (
              <p role="status">
                {submitSuccess}
              </p>
            )}

            <div className="corporate-form-footer">
              <p className="corporate-form-note">
                Sending this form is an inquiry only. Your event
                is not confirmed until arrangements have been
                discussed and confirmed with the RIO Cinema team.
              </p>

              <button
                type="submit"
                className="corporate-submit-button"
                disabled={isSubmitting}
              >
                <Send size={17} />
                {isSubmitting ? "Submitting..." : "Send Inquiry"}
                {!isSubmitting && <ArrowRight size={17} />}
              </button>
            </div>
          </form>
        </div>
      </section>

    </main>
  );
}

export default CorporateBookingsPage;
