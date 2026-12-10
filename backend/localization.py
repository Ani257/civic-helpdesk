"""Static localized acknowledgements for newly registered complaints."""

ACKNOWLEDGEMENT_TEMPLATES = {
    "English": "Your complaint has been registered under {department}. Ticket ID: {ticket_id}.",
    "Kannada": "ನಿಮ್ಮ ದೂರನ್ನು {department} ಇಲಾಖೆಯಲ್ಲಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ. ಟಿಕೆಟ್ ಐಡಿ: {ticket_id}.",
    "Hindi": "आपकी शिकायत {department} विभाग में दर्ज कर ली गई है। टिकट आईडी: {ticket_id}।",
}


def get_localized_acknowledgement(
    language: str,
    ticket_id: str,
    department: str,
) -> str:
    """Format a static acknowledgement, defaulting to English for unknown keys."""
    template = ACKNOWLEDGEMENT_TEMPLATES.get(
        language, ACKNOWLEDGEMENT_TEMPLATES["English"]
    )
    return template.format(department=department, ticket_id=ticket_id)
