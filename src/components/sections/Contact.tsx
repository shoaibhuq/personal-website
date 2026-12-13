import {
  BuildingOffice2Icon,
  EnvelopeIcon,
  PhoneIcon,
  ArrowDownTrayIcon,
} from "@heroicons/react/24/outline";

import { motion } from "motion/react";

import LinkedInIcon from "../../assets/social-icons/svg/Color/LinkedIn.svg";
import InstagramIcon from "../../assets/social-icons/svg/Color/Instagram.svg";
import GithubIcon from "../../assets/social-icons/svg/Color/Github.svg";
import shoaib_resume from "../../assets/Contact/shoaib_resume.pdf";

export default function Contact() {
  return (
    <div className="relative isolate bg-black min-h-screen">
      <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2">
        {/* Left Column */}
        <div className="relative px-6 pb-20 pt-24 sm:pt-32 lg:static lg:px-8 lg:py-48">
          <div className="mx-auto max-w-xl lg:mx-0 lg:max-w-lg">
            <motion.h1
              className="text-pretty text-4xl font-semibold tracking-tight text-white sm:text-5xl"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 0.77, 0.47, 0.97] }}
            >
              Get in touch
            </motion.h1>
            <dl className="mt-10 space-y-4 text-base/7 text-gray-300">
              <motion.div
                className="flex gap-x-4"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <dt className="flex-none">
                  <span className="sr-only">Address</span>
                  <BuildingOffice2Icon
                    aria-hidden="true"
                    className="h-7 w-6 text-gray-400"
                  />
                </dt>
                <dd>Dallas, TX</dd>
              </motion.div>
              <motion.div
                className="flex gap-x-4"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
              >
                <dt className="flex-none">
                  <span className="sr-only">Telephone</span>
                  <PhoneIcon
                    aria-hidden="true"
                    className="h-7 w-6 text-gray-400"
                  />
                </dt>
                <dd>
                  <a href="tel:+14693890421" className="hover:text-white">
                    +1 (469) 389-0421
                  </a>
                </dd>
              </motion.div>
              <motion.div
                className="flex gap-x-4"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.4 }}
              >
                <dt className="flex-none">
                  <span className="sr-only">Email</span>
                  <EnvelopeIcon
                    aria-hidden="true"
                    className="h-7 w-6 text-gray-400"
                  />
                </dt>
                <dd>
                  <a
                    href="mailto:huq.shoaib@gmail.com"
                    className="hover:text-white"
                  >
                    huq.shoaib@gmail.com
                  </a>
                </dd>
              </motion.div>
            </dl>
          </div>
        </div>

        {/* Right Column */}
        <motion.div
          className="px-6 pt-12 pb-28 sm:scroll-pt-24 lg:px-8 lg:py-48"
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="mx-auto max-w-xl lg:mx-0 lg:max-w-lg">
            <div className="space-y-6">
              <motion.a
                href="mailto:huq.shoaib@gmail.com"
                className="flex items-center gap-x-4 rounded-lg bg-white/5 px-6 py-4 text-white hover:bg-white/10 transition-colors duration-200"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                whileHover={{ scale: 1.05 }}
              >
                <EnvelopeIcon className="h-6 w-6" />
                <span>Send an email</span>
              </motion.a>

              <motion.a
                href="https://www.instagram.com/cotton_shwab_/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-x-4 rounded-lg bg-white/5 px-6 py-4 text-white hover:bg-white/10 transition-colors duration-200"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.2 }}
                whileHover={{ scale: 1.05 }}
              >
                <img className="h-6 w-6" src={InstagramIcon} alt="" />
                <span>Instagram</span>
              </motion.a>

              <motion.a
                href="https://www.linkedin.com/in/shoaibhuq"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-x-4 rounded-lg bg-white/5 px-6 py-4 text-white hover:bg-white/10 transition-colors duration-200"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.3 }}
                whileHover={{ scale: 1.05 }}
              >
                <img className="h-6 w-6" src={LinkedInIcon} alt="" />
                <span>LinkedIn</span>
              </motion.a>

              <motion.a
                href="https://github.com/shoaibhuq"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-x-4 rounded-lg bg-white/5 px-6 py-4 text-white hover:bg-white/10 transition-colors duration-200"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.4 }}
                whileHover={{ scale: 1.05 }}
              >
                <img className="h-6 w-6" src={GithubIcon} alt="" />
                <span>GitHub</span>
              </motion.a>

              <motion.a
                href={shoaib_resume}
                download="Shoaib_Huq_Resume.pdf"
                className="flex items-center gap-x-4 rounded-lg bg-white/15 px-6 py-4 text-white hover:bg-white/25 transition-colors duration-200"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.5 }}
                whileHover={{ scale: 1.05 }}
              >
                <ArrowDownTrayIcon className="h-6 w-6" />
                <span>Download Resume</span>
              </motion.a>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
