import { useEffect, useState } from "react";
import api from "../../api/axios";

const DEFAULT_OFFICE = {
    name: "Municipal Social Welfare and Development Office",
    address: "",
    email: "",
    phone: "",
};

function PublicHome({ onApply, onTrack, onUpload, onClientLogin }) {
    const [services, setServices] = useState([]);
    const [announcements, setAnnouncements] = useState([]);
    const [office, setOffice] = useState(DEFAULT_OFFICE);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [announcementError, setAnnouncementError] = useState("");
    const [officeError, setOfficeError] = useState("");

    useEffect(() => {
        const fetchServices = async () => {
            try {
                const response = await api.get("/services");
                const data = response?.data?.data;
                setServices(Array.isArray(data) ? data : []);
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load available services."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchServices();
    }, []);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const response = await api.get("/announcements");
                const data = response?.data?.data;
                setAnnouncements(Array.isArray(data) ? data : []);
            } catch (err) {
                setAnnouncementError(
                    err.response?.data?.message ||
                    "Unable to load current announcements."
                );
            }
        };

        fetchAnnouncements();
    }, []);

    useEffect(() => {
        const fetchOfficeProfile = async () => {
            try {
                const response = await api.get("/office-profile");
                const data = response?.data?.data;
                if (data && typeof data === "object" && !Array.isArray(data)) {
                    setOffice({
                        ...DEFAULT_OFFICE,
                        ...data,
                        name: data.name || DEFAULT_OFFICE.name,
                    });
                } else {
                    setOffice(DEFAULT_OFFICE);
                }
            } catch (err) {
                setOfficeError(
                    err.response?.data?.message ||
                    "Unable to load office contact information."
                );
            }
        };

        fetchOfficeProfile();
    }, []);

    const officeName = office?.name || DEFAULT_OFFICE.name;
    const activeServices = Array.isArray(services)
        ? services.filter((service) => service?.is_active)
        : [];
    const safeAnnouncements = Array.isArray(announcements) ? announcements : [];

    return (
        <div className="public-home">
            <nav className="public-navbar">
                <div className="public-brand">
                    <div className="public-logo">MS</div>
                    <div>
                        <h2>{officeName === DEFAULT_OFFICE.name ? "MSWDO" : officeName}</h2>
                        <span>Online Services Portal</span>
                    </div>
                </div>

                <div className="public-nav-links">
                    <a href="#home">Home</a>
                    <a href="#services">Services</a>
                    <a href="#announcements">Announcements</a>
                    <a href="#about">About</a>
                    <a href="#contact">Contact</a>
                </div>

                <button
                    type="button"
                    className="public-login-button"
                    onClick={onClientLogin}
                >
                    Login / Sign Up
                </button>
            </nav>

            <section className="public-hero" id="home">
                <div className="public-hero-inner">
                <div className="public-hero-content">
                    <h1>
                        Making public support
                        <span> accessible, clear, and efficient.</span>
                    </h1>

                    <p>
                        Apply for assistance, upload supporting documents, and
                        monitor your application status with a simple and secure
                        digital experience designed for families and clients.
                    </p>

                    <div className="public-trust-row" aria-label="Service benefits">
                        <span>Fast processing</span>
                        <span>Open access</span>
                        <span>Secure portal</span>
                    </div>

                    <div className="public-hero-actions">
                        <button
                            type="button"
                            className="public-primary-button"
                            onClick={onApply}
                        >
                            Apply for Assistance
                        </button>

                        <button
                            type="button"
                            className="public-secondary-button"
                            onClick={onTrack}
                        >
                            Track Application
                        </button>

                        <button
                            type="button"
                            className="public-secondary-button"
                            onClick={onUpload}
                        >
                            Upload Requirements
                        </button>

                        <a href="#services" className="public-secondary-button">
                            Explore Services
                        </a>
                    </div>
                </div>

                <div className="public-hero-card">
                    <div className="public-hero-icon" aria-hidden="true">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                            <path d="m9 12 2 2 4-4" />
                        </svg>
                    </div>
                    <h2>Serbisyo para sa Lahat</h2>
                    <p>
                        Dedicated to providing accessible and responsive
                        social welfare services to every individual and family.
                    </p>
                    <div className="public-card-line"></div>
                    <div className="public-hero-metrics">
                        <div>
                            <strong>24/7</strong>
                            <span>Digital access</span>
                        </div>
                        <div>
                            <strong>1 Portal</strong>
                            <span>All services</span>
                        </div>
                    </div>
                    <span>MSWDO Online Service Portal</span>
                </div>
                </div>
            </section>

            <section className="public-metrics-section" aria-label="Portal highlights">
                <div className="public-metric-card">
                    <strong>5+</strong>
                    <span>Available service programs</span>
                </div>
                <div className="public-metric-card">
                    <strong>100%</strong>
                    <span>Online application support</span>
                </div>
                <div className="public-metric-card">
                    <strong>Guided</strong>
                    <span>Application tracking</span>
                </div>
            </section>

            <section className="public-steps-section">
                <div className="public-section-heading">
                    <h2>Simple steps to get the support you need</h2>
                </div>

                <div className="public-steps-grid">
                    <article className="public-step-card">
                        <div className="public-step-number">01</div>
                        <h3>Choose a service</h3>
                        <p>Browse the social welfare options available to families and individuals.</p>
                    </article>
                    <article className="public-step-card">
                        <div className="public-step-number">02</div>
                        <h3>Submit your request</h3>
                        <p>Fill out your application form and upload the necessary requirements.</p>
                    </article>
                    <article className="public-step-card">
                        <div className="public-step-number">03</div>
                        <h3>Track progress</h3>
                        <p>Monitor your request updates and stay informed through the portal.</p>
                    </article>
                </div>
            </section>

            <section className="public-services-section" id="services">
                <div className="public-section-heading">
                    <h2>Available Social Welfare Services</h2>
                    <p>
                        Explore the services offered by the Municipal Social
                        Welfare and Development Office.
                    </p>
                </div>

                {loading ? (
                    <p className="public-loading">Loading services...</p>
                ) : error ? (
                    <p className="public-error">{error}</p>
                ) : activeServices.length === 0 ? (
                    <div className="public-empty-state">
                        <svg className="public-empty-art" width="120" height="92" viewBox="0 0 120 92" fill="none" aria-hidden="true">
                            <rect x="18" y="18" width="84" height="60" rx="12" fill="#ffffff" stroke="#d5e1ea" strokeWidth="1.5" />
                            <rect x="28" y="30" width="38" height="8" rx="4" fill="#e0f2f1" />
                            <rect x="28" y="44" width="64" height="6" rx="3" fill="#e8eef3" />
                            <rect x="28" y="56" width="50" height="6" rx="3" fill="#e8eef3" />
                            <circle cx="88" cy="24" r="14" fill="#e0f2f1" stroke="#ffffff" strokeWidth="3" />
                            <path d="M88 18v7m0 3.5v.5" stroke="#087e8b" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>
                        <p className="public-loading">
                            No services are currently available.
                        </p>
                    </div>
                ) : (
                    <div className="public-services-grid">
                        {activeServices.map((service, index) => (
                                <div className="public-service-card" key={service?.id ?? service?.service_name ?? index}>
                                    <div className="public-service-icon" aria-hidden="true">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                            <polyline points="14 2 14 8 20 8" />
                                            <line x1="16" y1="13" x2="8" y2="13" />
                                            <line x1="16" y1="17" x2="8" y2="17" />
                                        </svg>
                                    </div>

                                    <h3>{service?.service_name ?? "Service"}</h3>

                                    <p>
                                        {service?.description ||
                                            "Contact the MSWDO office for more information."}
                                    </p>

                                    <div className="public-requirements">
                                        <strong>Requirements</strong>
                                        <p>
                                            {service?.requirements ||
                                                "Please contact the MSWDO office."}
                                        </p>
                                    </div>
                                    {service?.eligibility && (
                                        <div className="public-requirements">
                                            <strong>Eligibility</strong>
                                            <p>{service.eligibility}</p>
                                        </div>
                                    )}
                                </div>
                            ))}
                    </div>
                )}
            </section>

            <section className="public-announcements-section" id="announcements">
                <div className="public-section-heading">
                    <h2>Announcements</h2>
                    <p>Office updates and notices for our clients.</p>
                </div>
                {safeAnnouncements.length ? (
                    <div className="public-announcements-grid">
                        {safeAnnouncements.map((announcement, index) => (
                            <article className="public-announcement-card" key={announcement?.id ?? announcement?.title ?? index}>
                                <span className="public-announcement-date">
                                    {announcement?.published_at
                                        ? new Date(announcement.published_at).toLocaleDateString()
                                        : "MSWDO NOTICE"}
                                </span>
                                <h3>{announcement?.title ?? "Announcement"}</h3>
                                <p>{announcement?.content ?? ""}</p>
                            </article>
                        ))}
                    </div>
                ) : (
                    <div className="public-empty-state">
                        <svg className="public-empty-art" width="120" height="92" viewBox="0 0 120 92" fill="none" aria-hidden="true">
                            <rect x="20" y="20" width="80" height="56" rx="12" fill="#ffffff" stroke="#d5e1ea" strokeWidth="1.5" />
                            <path d="M34 40h28M34 50h44M34 60h32" stroke="#d5e1ea" strokeWidth="4" strokeLinecap="round" />
                            <circle cx="88" cy="26" r="14" fill="#e0f2f1" stroke="#ffffff" strokeWidth="3" />
                            <path d="M83 28a5 5 0 0 1 10 0c0 3 1.5 4.5 2 5H81c.5-.5 2-2 2-5Z" stroke="#087e8b" strokeWidth="1.8" strokeLinejoin="round" />
                        </svg>
                        <p className="public-loading">No announcements at this time.</p>
                    </div>
                )}
                {announcementError && (
                    <p className="public-error">{announcementError}</p>
                )}
            </section>

            <section className="public-about-section" id="about">
                <div>
                    <h2>Committed to helping families and communities thrive.</h2>
                </div>

                <p>
                    The Municipal Social Welfare and Development Office provides
                    programs and assistance to individuals and families who need
                    support. Our digital portal is designed to make access to
                    services, application updates, and office communication more
                    transparent and user-friendly.
                </p>
            </section>

            <section className="public-contact-section" id="contact">
                <div className="public-contact-copy">
                    <h2>Need Assistance?</h2>
                    <p>
                        Visit or contact {officeName} for inquiries, document concerns,
                        and further assistance.
                    </p>
                    {officeError && <p className="public-error">{officeError}</p>}
                </div>
                {(office?.address || office?.email || office?.phone) && (
                    <div className="public-contact-details">
                        {office?.address && (
                            <div className="public-contact-item">
                                <strong>Office Address</strong>
                                <span>{office.address}</span>
                            </div>
                        )}
                        {office?.email && (
                            <div className="public-contact-item">
                                <strong>Email</strong>
                                <a href={`mailto:${office.email}`}>{office.email}</a>
                            </div>
                        )}
                        {office?.phone && (
                            <div className="public-contact-item">
                                <strong>Phone</strong>
                                <a href={`tel:${office.phone}`}>{office.phone}</a>
                            </div>
                        )}
                    </div>
                )}
            </section>

            <footer className="public-footer">
                <strong>{officeName} Online Services Portal</strong>
                <span>© 2026 {officeName}</span>
            </footer>
        </div>
    );
}

export default PublicHome;