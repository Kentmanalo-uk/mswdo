import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import PublicHome from "./PublicHome";
import api from "../../api/axios";

vi.mock("../../api/axios", () => ({
    default: {
        get: vi.fn(),
    },
}));

const noop = () => {};

describe("PublicHome", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renders safely while API data is still loading", () => {
        api.get.mockImplementation(() => new Promise(() => {}));

        render(
            <PublicHome
                onApply={noop}
                onTrack={noop}
                onUpload={noop}
                onClientLogin={noop}
            />
        );

        expect(screen.getByText("MSWDO")).toBeInTheDocument();
        expect(screen.getByText("Loading services...")).toBeInTheDocument();
        expect(screen.getByText("No announcements at this time.")).toBeInTheDocument();
    });

    it("renders safely on an empty or non-JSON API response", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/office-profile") {
                return Promise.resolve({ data: "<!doctype html><html></html>" });
            }
            return Promise.resolve({ data: {} });
        });

        render(
            <PublicHome
                onApply={noop}
                onTrack={noop}
                onUpload={noop}
                onClientLogin={noop}
            />
        );

        await waitFor(() => {
            expect(screen.getByText("No services are currently available.")).toBeInTheDocument();
        });

        expect(screen.getByText("MSWDO")).toBeInTheDocument();
        expect(screen.getByText("No announcements at this time.")).toBeInTheDocument();
    });

    it("renders safely when API responses have missing nested fields", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/office-profile") {
                return Promise.resolve({ data: { success: true, data: { email: "info@mswdo.gov.ph" } } });
            }
            if (url === "/services") {
                return Promise.resolve({
                    data: {
                        success: true,
                        data: [{ id: 1, is_active: true }],
                    },
                });
            }
            if (url === "/announcements") {
                return Promise.resolve({
                    data: {
                        success: true,
                        data: [{ id: 10 }],
                    },
                });
            }
            return Promise.resolve({ data: {} });
        });

        render(
            <PublicHome
                onApply={noop}
                onTrack={noop}
                onUpload={noop}
                onClientLogin={noop}
            />
        );

        await waitFor(() => {
            expect(screen.getByText("info@mswdo.gov.ph")).toBeInTheDocument();
        });

        expect(screen.getByText("MSWDO")).toBeInTheDocument();
        expect(screen.getByText("MSWDO NOTICE")).toBeInTheDocument();
    });

    it("renders normally with populated API responses", async () => {
        api.get.mockImplementation((url) => {
            if (url === "/office-profile") {
                return Promise.resolve({
                    data: {
                        success: true,
                        data: {
                            name: "MSWDO Victoria",
                            address: "Poblacion I, Victoria",
                            email: "mswdo@victoria.gov.ph",
                            phone: "09171234567",
                        },
                    },
                });
            }
            if (url === "/services") {
                return Promise.resolve({
                    data: {
                        success: true,
                        data: [
                            {
                                id: 1,
                                service_name: "Medical Assistance",
                                description: "Support for medical needs",
                                requirements: "Valid ID",
                                eligibility: "Indigent residents",
                                is_active: true,
                            },
                        ],
                    },
                });
            }
            if (url === "/announcements") {
                return Promise.resolve({
                    data: {
                        success: true,
                        data: [
                            {
                                id: 10,
                                title: "Office Advisory",
                                content: "Open Monday to Friday",
                                published_at: "2026-12-01T00:00:00Z",
                            },
                        ],
                    },
                });
            }
            return Promise.resolve({ data: {} });
        });

        render(
            <PublicHome
                onApply={noop}
                onTrack={noop}
                onUpload={noop}
                onClientLogin={noop}
            />
        );

        await waitFor(() => {
            expect(screen.getByText("MSWDO Victoria")).toBeInTheDocument();
            expect(screen.getByText("Medical Assistance")).toBeInTheDocument();
            expect(screen.getByText("Office Advisory")).toBeInTheDocument();
        });
    });

    it("renders fallback error states safely when API requests fail with 502", async () => {
        api.get.mockRejectedValue({
            response: { status: 502, data: { message: "Backend unavailable." } },
        });

        render(
            <PublicHome
                onApply={noop}
                onTrack={noop}
                onUpload={noop}
                onClientLogin={noop}
            />
        );

        await waitFor(() => {
            expect(screen.getAllByText("Backend unavailable.")).toHaveLength(3);
        });

        expect(screen.getByText("MSWDO")).toBeInTheDocument();
        expect(screen.getByText("No announcements at this time.")).toBeInTheDocument();
    });
});
