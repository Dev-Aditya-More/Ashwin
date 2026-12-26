"use client";

import { FaInstagram, FaFacebookF } from "react-icons/fa";
import { MdEmail } from "react-icons/md";

export default function SocialLinks() {
  return (
    <div className="flex items-center gap-6">
      <a
        href="https://www.instagram.com/ashwin__creations/"
        target="_blank"
        rel="noopener noreferrer"
        className="text-white/70 hover:text-[var(--gold-light)] transition duration-300 transform hover:scale-110 hover:drop-shadow-[0_0_6px_rgba(221,192,138,0.6)]"
      >
        <FaInstagram size={20} />
      </a>

      <a
        href="https://www.facebook.com/1040255155841760?ref=PROFILE_EDIT_xav_ig_profile_page_web"
        target="_blank"
        rel="noopener noreferrer"
        className="text-white/70 hover:text-[var(--gold-light)] transition duration-300 transform hover:scale-110 hover:drop-shadow-[0_0_6px_rgba(221,192,138,0.6)]"
      >
        <FaFacebookF size={20} />
      </a>

      <a
    href="https://mail.google.com/mail/?view=cm&to=vikas@ashwincreations.com"
    target="_blank"
    className="text-white/70 hover:text-[var(--gold-light)] transition duration-300 transform hover:scale-110 hover:drop-shadow-[0_0_6px_rgba(221,192,138,0.6)]"
  >
    <MdEmail size={20} />
  </a>
    </div>
  );
}
