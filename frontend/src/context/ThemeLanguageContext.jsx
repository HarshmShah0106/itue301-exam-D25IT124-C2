import { createContext, useContext, useEffect, useState } from "react";

const THEME_KEY = "medislot_theme";
const LANG_KEY = "medislot_lang";

const TRANSLATIONS = {
  en: {
    bookAppointment: "Book Appointment",
    myAppointments: "My Appointments",
    doctorPanel: "Doctor Panel",
    adminPanel: "Admin Panel",
    settings: "Settings",
    logout: "Logout",
  },
  hi: {
    bookAppointment: "अपॉइंटमेंट बुक करें",
    myAppointments: "मेरे अपॉइंटमेंट",
    doctorPanel: "डॉक्टर पैनल",
    adminPanel: "एडमिन पैनल",
    settings: "सेटिंग्स",
    logout: "लॉगआउट",
  },
  gu: {
    bookAppointment: "એપોઇન્ટમેન્ટ બુક કરો",
    myAppointments: "મારી એપોઇન્ટમેન્ટ્સ",
    doctorPanel: "ડૉક્ટર પેનલ",
    adminPanel: "એડમિન પેનલ",
    settings: "સેટિંગ્સ",
    logout: "લૉગઆઉટ",
  },
};

const ThemeLanguageContext = createContext(null);

export function ThemeLanguageProvider({ children }) {
  const [theme, setTheme] = useState(
    () => localStorage.getItem(THEME_KEY) || "light"
  );
  const [language, setLanguage] = useState(
    () => localStorage.getItem(LANG_KEY) || "en"
  );

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = theme === "dark" || (theme === "system" && prefersDark);
    document.documentElement.setAttribute(
      "data-theme",
      isDark ? "dark" : "light"
    );
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, language);
  }, [language]);

  function t(key) {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key;
  }

  return (
    <ThemeLanguageContext.Provider
      value={{ theme, setTheme, language, setLanguage, t }}
    >
      {children}
    </ThemeLanguageContext.Provider>
  );
}

export function useThemeLanguage() {
  const ctx = useContext(ThemeLanguageContext);
  if (!ctx) {
    throw new Error(
      "useThemeLanguage must be used within a ThemeLanguageProvider"
    );
  }
  return ctx;
}
