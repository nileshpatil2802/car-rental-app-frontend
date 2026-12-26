import { carBooking } from "../services/carService";

export const handleBookingResponse = (response, { addBooking } = {}) => {
  if (response?.error || response?.success === false) {
    throw new Error(response.message || "Booking failed");
  }

  let bookingData = null;
  let bookingId = null;
  let success = false;
  let message = "";

  if (Array.isArray(response)) {
    const latestBooking = response[response.length - 1];
    if (latestBooking) {
      bookingData = latestBooking;
      bookingId = latestBooking.bookingId || latestBooking.id;
      success = true;
      message = "Booking request sent to admin successfully!";
      addBooking?.(latestBooking);
    }
  } else if (response?.data) {
    bookingData = response.data;
    bookingId = bookingData.bookingId || bookingData.id;
    success = true;
    message = response.message || "Booking request sent to admin successfully!";
    addBooking?.(bookingData);
  } else if (response?.bookingId || response?.id) {
    bookingData = response;
    bookingId = response.bookingId || response.id;
    success = true;
    message = "Booking request sent to admin successfully!";
    addBooking?.(response);
  } else if (response?.message && response?.status) {
    success = response.status === "success";
    message = response.message;
    bookingId = response.bookingId ?? null;
  } else {
    throw new Error("Unexpected response format from server");
  }

  return { success, message, bookingData, bookingId };
};

export const handleConfirmBooking = async (deps) => {
  const { formData, validateStep1, validateStep2, createBookingPayload, setStep, setIsLoading, setToast, navigate, addBooking } = deps;
  if (!validateStep1()) return setStep(1);
  if (formData.tripType === "SELF_DRIVE" && !validateStep2()) return setStep(2);

  setIsLoading(true);
  try {
    const response = await carBooking(createBookingPayload());
    const result = handleBookingResponse(response, { addBooking });
    if (!result.success) throw new Error(result.message);
    if (result.bookingId) localStorage.setItem("lastBookingId", result.bookingId);
    setToast({ message: result.message, type: "success" });
    setTimeout(() => navigate("/dashboard", { state: { activeTab: "bookings", newBookingId: result.bookingId } }), 2000);
  } catch (error) {
    setToast({ message: error?.message || "Booking failed!", type: "error" });
  } finally {
    setIsLoading(false);
  }
};

export const handleBookViaWhatsApp = async (deps) => {
  const { formData, validateStep1, validateStep2, createBookingPayload, buildWhatsAppMessage, setStep, setIsLoading, setToast, navigate, addBooking, whatsappNumber = "918378891656" } = deps;
  if (!validateStep1()) {
    setStep(1);
    setToast({ message: "Please complete all booking details first.", type: "error" });
    return;
  }
  if (formData.tripType === "SELF_DRIVE" && !validateStep2()) {
    setStep(2);
    setToast({ message: "Please complete the driver details.", type: "error" });
    return;
  }

  setIsLoading(true);
  try {
    const payload = createBookingPayload();
    const response = await carBooking(payload);
    const result = handleBookingResponse(response, { addBooking });
    if (!result.success || !result.bookingId) throw new Error(result.message || "Booking was not saved properly.");

    localStorage.setItem("lastBookingId", result.bookingId);
    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(buildWhatsAppMessage(payload, result.bookingData))}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setToast({ message: `Booking #${result.bookingId} saved successfully! Redirecting to WhatsApp...`, type: "success" });
    setTimeout(() => navigate("/dashboard", { state: { activeTab: "bookings", newBookingId: result.bookingId } }), 3000);
  } catch (error) {
    setToast({ message: error?.message || "Unable to process booking.", type: "error" });
  } finally {
    setIsLoading(false);
  }
};