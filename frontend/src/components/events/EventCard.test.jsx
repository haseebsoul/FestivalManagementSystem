// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import EventCard from "./EventCard";

afterEach(() => cleanup());

const event = {
  id: "event-1",
  code: "PUB001",
  title: "Public Availability Workshop",
  format: "Workshop",
  fee: 100,
  capacity: 6,
  occupied: 3,
  vacancies: 3,
  queueSize: 2,
  state: "Open",
  openingAt: "2027-05-08T07:00:00.000Z",
  closingAt: "2027-05-08T15:00:00.000Z"
};

describe("EventCard public availability", () => {
  it("shows occupied places, vacancies and queue counts supplied by the public API", () => {
    render(
      <MemoryRouter>
        <EventCard event={event}/>
      </MemoryRouter>
    );

    const availability = screen.getByLabelText("Public event availability");

    expect(availability.textContent).toContain("3 / 6 occupied");
    expect(availability.textContent).toContain("3 places vacant");
    expect(availability.textContent).toContain("2 waiting claims");
  });

  it("does not invent public availability when the API omits the counts", () => {
    const { occupied, vacancies, queueSize, ...withoutAvailability } = event;

    render(
      <MemoryRouter>
        <EventCard event={withoutAvailability}/>
      </MemoryRouter>
    );

    expect(screen.queryByLabelText("Public event availability")).toBeNull();
  });

  it("shows the event poster image and falls back to a generic cover on error", () => {
    render(
      <MemoryRouter>
        <EventCard event={{ ...event, imageUrl: "/events/hackathon.svg" }}/>
      </MemoryRouter>
    );
    const img = screen.getByAltText("Public Availability Workshop poster");
    expect(img.getAttribute("src")).toBe("/events/hackathon.svg");
    expect(img.getAttribute("loading")).toBe("lazy");
    fireEvent.error(img);
    expect(img.getAttribute("src")).not.toBe("/events/hackathon.svg");
  });
});
