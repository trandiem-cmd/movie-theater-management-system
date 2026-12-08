
import { useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import "./HelpSupportPage.css";

const faqs = [
  {
    question: "How do I book movie tickets?",
    answer:
      "Choose a movie, select a showtime, choose your seats and follow the booking steps to complete your reservation.",
  },
  {
    question: "Where can I find my tickets?",
    answer:
      "Log in to your customer account and open My Tickets to view your tickets.",
  },
  {
    question: "Can I pay at the cinema?",
    answer:
      "Yes. You can choose the Pay at Counter option when making your booking.",
  },
  {
    question: "Can I book tickets without an account?",
    answer:
      "Yes, you can make a booking as a guest without creating an account.",
  },
  {
    question: "How do I create a customer account?",
    answer:
      "Click Register on the website and fill in the required information to create your account.",
  },
  {
    question: "Can I reserve specific seats?",
    answer:
      "Yes. You can view the seating layout and select your preferred available seats when booking.",
  },
  {
    question: "Can I change my selected seats?",
    answer:
      "You can select different seats before completing your booking. Once your booking is confirmed, contact the cinema for assistance.",
  },
  {
    question: "Can I cancel my booking?",
    answer:
      "If you need to cancel a booking, please contact our cinema team for assistance.",
  },
  {
    question: "What happens if my reservation expires?",
    answer:
      "If your reservation expires before payment is completed, your held seats will be released and become available again.",
  },
  {
    question: "My payment did not go through. What should I do?",
    answer:
      "Check your booking and payment status before trying again. If you still have problems, contact our support team.",
  },
  {
    question: "What payment methods are available?",
    answer:
      "You can pay online through the available payment options or choose Pay at Counter when making your booking.",
  },
  {
    question: "I forgot my password. What should I do?",
    answer:
      "Go to the Login page and select Forgot Password to reset your password.",
  },
  {
    question: "How can I check movie showtimes?",
    answer:
      "Visit the Movies page, select a movie and browse the available showtimes.",
  },
  {
    question: "Can I book several tickets at once?",
    answer:
      "Yes. You can select multiple available seats during the same booking.",
  },
  {
    question: "How do I know if my booking is confirmed?",
    answer:
      "After completing your booking, check your booking details under My Tickets or your account.",
  },
  {
    question: "How early should I arrive at the cinema?",
    answer:
      "We recommend arriving before your movie starts so you have enough time to find your seats.",
  },
  {
    question: "Which cinemas does RIO Cinema have?",
    answer:
      "RIO Cinema currently has cinema locations in Oulu and Tampere.",
  },
];

function HelpSupportPage() {
  const [openIndex, setOpenIndex] = useState(null);
  const [search, setSearch] = useState("");

  const filteredFaqs = faqs
    .map((faq, index) => ({
      ...faq,
      originalIndex: index,
    }))
    .filter((faq) => {
      const searchText = search.trim().toLowerCase();

      if (!searchText) return true;

      return (
        faq.question.toLowerCase().includes(searchText) ||
        faq.answer.toLowerCase().includes(searchText)
      );
    });

  const toggleFaq = (index) => {
    setOpenIndex((current) => (current === index ? null : index));
  };

  const handleSearch = (value) => {
    setSearch(value);
    setOpenIndex(null);
  };

  return (
    <div className="help-support-page">
      <main className="help-support-container">
        <div className="help-support-brand">RIO CINEMA</div>

        <h1>Frequently Asked Questions</h1>

        <p className="help-support-intro">
          Find answers to common questions about your RIO Cinema experience.
        </p>

        {/* Search */}
        <div className="help-search">
          <Search size={17} />

          <input
            type="search"
            placeholder="Search for a question..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            aria-label="Search frequently asked questions"
          />

          {search && (
            <button
              type="button"
              className="help-search-clear"
              onClick={() => handleSearch("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <p className="help-results-count">
          {search.trim()
            ? `${filteredFaqs.length} ${
                filteredFaqs.length === 1 ? "result" : "results"
              } found`
            : `${faqs.length} frequently asked questions`}
        </p>

        {/* FAQ list */}
        <div className="help-faq-list">
          {filteredFaqs.map((faq) => {
            const isOpen = openIndex === faq.originalIndex;

            return (
              <div
                className={`help-faq-item ${isOpen ? "active" : ""}`}
                key={faq.originalIndex}
              >
                <button
                  type="button"
                  className="help-faq-question"
                  onClick={() => toggleFaq(faq.originalIndex)}
                  aria-expanded={isOpen}
                >
                  <span>{faq.question}</span>

                  <span className="help-faq-icon">
                    <span>{isOpen ? "−" : "+"}</span>
                  </span>
                </button>

                <div
                  className={`help-faq-answer ${isOpen ? "open" : ""}`}
                  aria-hidden={!isOpen}
                  inert={!isOpen}
                >
                  <div className="help-faq-answer-inner">
                    <p>{faq.answer}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* No search results */}
        {filteredFaqs.length === 0 && (
          <div className="help-no-results">
            <h3>No questions found</h3>

            <p>
              Sorry, we couldn't find an answer matching your search.
              Try different keywords or contact our team for help.
            </p>

            <button
              type="button"
              className="help-clear-search"
              onClick={() => handleSearch("")}
            >
              Show all questions
            </button>
          </div>
        )}

        {/* Contact section */}
        <div className="help-contact">
          <h3>Still need help?</h3>

          <p>
            Can't find the answer you're looking for?
            Get in touch with our team.
          </p>

          <Link to="/contact" className="help-contact-button">
            Contact Us
          </Link>
        </div>
      </main>
    </div>
  );
}

export default HelpSupportPage;
