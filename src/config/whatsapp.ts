export const whatsappConfig = {
  baseUrl: "https://wa.me",
  // Formato internacional solo con dígitos (código de país + número). Vacío abre WhatsApp sin chat destino.
  phone: import.meta.env.VITE_WHATSAPP_PHONE ?? "",
};
