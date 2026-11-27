function isValidId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function validateCreateReservation(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request body must be a JSON object" };
  }

  const {
    showtimeId,
    seatIds = [],
    wheelchairSpaceIds = [],
    customerEmail,
  } = input;

  // Validate showtime ID
  if (!isValidId(showtimeId)) {
    return { error: "Invalid showtime ID" };
  }

  // Validate selected seats and wheelchair spaces
  if (
    !Array.isArray(seatIds) ||
    !Array.isArray(wheelchairSpaceIds)
  ) {
    return { error: "Invalid seat selection" };
  }

  if (
    seatIds.some((id) => !isValidId(id)) ||
    wheelchairSpaceIds.some((id) => !isValidId(id))
  ) {
    return { error: "Invalid seat ID" };
  }

  // Prevent duplicate IDs
  if (
    new Set(seatIds).size !== seatIds.length ||
    new Set(wheelchairSpaceIds).size !== wheelchairSpaceIds.length
  ) {
    return { error: "Duplicate seat IDs are not allowed" };
  }

  // Validate total number of selected seats
  const totalSelected = seatIds.length + wheelchairSpaceIds.length;

  if (totalSelected === 0) {
    return { error: "Select at least one seat" };
  }

  if (totalSelected > 6) {
    return { error: "A maximum of six tickets can be reserved" };
  }

  // Validate customer email if provided
  if (
    customerEmail !== undefined &&
    (
      typeof customerEmail !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
    )
  ) {
    return { error: "A valid customer email is required" };
  }

  return {
    value: {
      showtimeId,
      seatIds,
      wheelchairSpaceIds,
      customerEmail: customerEmail?.trim().toLowerCase(),
      totalSelected,
    },
  };
}
