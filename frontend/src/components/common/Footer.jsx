
import { useState } from "react";
import "./Footer.css";

const footerSections = [
  {
    title: "QUICK LINKS",
    links: [
      { label: "Movies", href: "/movies" },
      { label: "Cinema", href: "/theaters" },
    ],
  },
  {
    title: "EXPLORE",
    links: [
      { label: "Now Showing", href: "/movies" },
      { label: "All Movies", href: "/movies" },
    ],
  },
  {
    title: "OUR CINEMA",
    links: [
      { label: "Oulu", href: "/theaters" },
      { label: "Tampere", href: "/theaters" },
    ],
  },
  {
    title: "CUSTOMER SERVICE",
    links: [
      { label: "Contact Us", href: "/contact" },
      { label: "Booking Info", href: "/booking-info" },
      { label: "Help & Support", href: "/help" },
    ],
  },
  {
    title: "BUSINESS",
    links: [
      { label: "Corporate Booking", href: "/corporate" },
      {
        label: "Corporate Services",
        href: "/corporate#corporate-services",
      },
      {
        label: "Contact Corporate Team",
        href: "/corporate#corporate-inquiry",
      },
    ],
  },
];

function Footer() {
  const [expandedSections, setExpandedSections] = useState({});

  const toggleSection = (index) => {
    setExpandedSections((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        {footerSections.map((section, index) => {
          const isExpanded = !!expandedSections[index];

          return (
            <div className="footer-column" key={section.title}>
              <button
                type="button"
                className="footer-heading"
                aria-expanded={isExpanded}
                aria-controls={`footer-links-${index}`}
                onClick={() => toggleSection(index)}
              >
                <span>{section.title}</span>
                <span className="footer-chevron" aria-hidden="true">
                  {isExpanded ? "−" : "+"}
                </span>
              </button>

              <div
                id={`footer-links-${index}`}
                className={`footer-links ${
                  isExpanded ? "expanded" : ""
                }`}
              >
                {section.links.map((link) => (
                  <a href={link.href} key={link.label}>
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </footer>
  );
}

export default Footer;
