import * as React from "react";
import Image from "next/image";
import { Metadata } from "next";
import { Clock, ChevronDown, Mail } from "lucide-react";
import { getSiteSettings } from "@/server/queries/settings";
import { ContactForm } from "./contact-form";
import { buildPageMetadata, getFaqPageJsonLd, safeJsonLd } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact & Institutional Location",
  description:
    "Contact BTIB Lab at the Dept. of Biotechnology & Genetic Engineering (JU BGE), Jahangirnagar University, Savar, Dhaka-1342 for M.Sc./Ph.D. thesis opportunities and collaborations.",
  path: "/contact",
  keywords: [
    "JU BGE contact",
    "MSc PhD thesis JU BGE",
    "join biotechnology research lab Jahangirnagar University",
    "BTIB Lab Savar Dhaka",
  ],
});

const CONTACT_FAQS = [
  {
    question: "What is BTIB Lab at Jahangirnagar University (JU BGE)?",
    answer:
      "The Bioresources Technology and Industrial Biotechnology Laboratory (BTIB Lab) is a translational research laboratory within the Department of Biotechnology & Genetic Engineering (BGE) at Jahangirnagar University (JU), Savar, Dhaka-1342, established in 2012 and led by Prof. Mohammad Shahedur Rahman.",
  },
  {
    question: "Where is BTIB Lab located inside Jahangirnagar University, Savar?",
    answer:
      "BTIB Lab is located in the Department of Biotechnology & Genetic Engineering under the Faculty of Biological Sciences at Jahangirnagar University, Savar, Dhaka-1342, Bangladesh. The campus 250L Liquid-Tree photobioreactor is also deployed at JU.",
  },
  {
    question: "What is the 250L Liquid-Tree photobioreactor at JU?",
    answer:
      "Deployed by BTIB Lab at Jahangirnagar University, the 250L Liquid-Tree is Bangladesh's first operational urban microalgae (Chlorella vulgaris) photobioreactor engineered for continuous atmospheric CO2 capture and clean oxygen generation.",
  },
  {
    question: "How can B.Sc., M.Sc., M.Phil., or Ph.D. students join BTIB Lab at JU BGE?",
    answer:
      "Prospective thesis students and researchers enrolled in or applying to the Department of Biotechnology & Genetic Engineering (JU BGE) can reach out via the contact form on this page or email rahmanms@bgeju.edu.bd with their CV and research interests.",
  },
  {
    question: "What analytical instruments and fermentation facilities are available at BTIB Lab, JU?",
    answer:
      "The laboratory houses automated stirred-tank bioreactors, photobioreactor columns, HPLC analytical systems, a -80°C microbial culture repository, and biomaterials testing equipment.",
  },
  {
    question: "What research labs exist at JU BGE (Jahangirnagar University) and how does BTIB Lab collaborate?",
    answer:
      "BTIB Lab is a flagship bioresource and industrial biotechnology research laboratory within the Department of Biotechnology & Genetic Engineering (JU BGE), collaborating across JU labs on microbial bioprospecting, genetic engineering, molecular diagnostics, and sustainable bioprocesses.",
  },
  {
    question: "Does BTIB Lab support genetic engineering and bioresource research at JU?",
    answer:
      "Yes. Researchers at BTIB Lab (JU BGE) conduct indigenous bioresource screening, microbial genetics, enzyme engineering, computational biology, and industrial fermentation research for academic and industrial partners across Bangladesh.",
  },
];

export const revalidate = 60;

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const faqJsonLd = getFaqPageJsonLd(CONTACT_FAQS);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-16 space-y-6 sm:space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />
      {/* Header */}
      <section className="space-y-2 sm:space-y-4 max-w-4xl">
        <h1 className="text-3xl sm:text-4xl lg:text-6xl font-black font-sans tracking-tight text-[var(--text-primary)] leading-[1.12] sm:leading-[1.08]">
          Contact the Laboratory
        </h1>

        <p className="text-xs sm:text-base lg:text-lg text-[var(--text-secondary)] leading-relaxed font-light">
          For academic thesis inquiries, postdoctoral fellowships, industrial biotechnology partnerships,
          or analytical sample characterization requests, please contact our research desk.
        </p>
      </section>

      {/* Main Grid: Form on left, Address & Institution on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-14 items-start">
        {/* Contact Form Column */}
        <div className="lg:col-span-7 p-4 sm:p-8 lg:p-10 rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-xs space-y-4 sm:space-y-6">
          <div className="space-y-1 sm:space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-black font-sans tracking-tight text-[var(--text-primary)]">
              Send an Academic Inquiry
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-light">
              Direct communication with faculty investigators and lab coordination staff.
            </p>
          </div>

          <ContactForm />
        </div>

        {/* Institutional Coordinates Column */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-8">
          <div className="p-4 sm:p-8 lg:p-10 rounded-md border border-[var(--border)] bg-[var(--surface)] space-y-4 sm:space-y-6 shadow-xs">
            {/* Campus Header & University Logo */}
            <div className="flex items-center gap-3 pb-2 border-b border-[var(--border)]">
              <div className="relative w-8 h-8 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center p-1 rounded border border-[var(--border)] bg-[var(--surface-raised)]">
                <Image
                  src="/images/ju-logo.png"
                  alt="Jahangirnagar University Logo"
                  width={36}
                  height={36}
                  className="w-full h-full object-contain theme-invert-dark"
                />
              </div>
              <div>
                <h3 className="font-bold text-sm sm:text-base text-[var(--text-primary)] leading-tight">
                  Jahangirnagar University
                </h3>
                <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                  Department of Biotechnology & Genetic Engineering
                </p>
              </div>
            </div>

            {/* Campus Image Header */}
            <div className="relative aspect-[2.1/1] sm:aspect-[16/9] rounded-md overflow-hidden border border-[var(--border)]">
              <Image
                src={settings?.heritageCampusImage || "/images/ju-lake.jpg"}
                alt="Jahangirnagar University Campus grounds"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 40vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-2 sm:bottom-3 left-2.5 sm:left-3 right-2.5 sm:right-3 text-[10px] sm:text-xs text-white/95 font-medium flex items-center justify-between">
                <span>Jahangirnagar University Campus</span>
                <span className="text-[9px] sm:text-[10px] font-mono opacity-80">Savar, Dhaka</span>
              </div>
            </div>

            <div className="space-y-3.5 sm:space-y-5">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="w-8 h-8 sm:w-10 sm:h-10 relative shrink-0 p-1 sm:p-1.5 rounded border border-[var(--border)] bg-[var(--surface-raised)] flex items-center justify-center">
                  <Image
                    src="/images/btib-logo.png"
                    alt="BTIB"
                    width={28}
                    height={28}
                    className="w-full h-full object-contain theme-invert-dark"
                  />
                </div>
                <div className="text-xs space-y-1">
                  <span className="font-semibold text-sm text-[var(--text-primary)] block">
                    Physical Facility Address
                  </span>
                  <p className="text-[var(--text-secondary)] leading-relaxed font-light">
                    {settings?.labName || "Bioresources Technology and Industrial Biotechnology Laboratory (BTIB Lab)"}
                    <br />
                    {settings?.departmentName || "Department of Biotechnology & Genetic Engineering"}
                    <br />
                    Faculty of Biological Sciences
                    <br />
                    {settings?.institutionName || "Jahangirnagar University"}, {settings?.address || "Savar, Dhaka-1342, Bangladesh"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded bg-[var(--bio-teal)]/10 text-[var(--bio-teal)] shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="text-xs space-y-1">
                  <span className="font-semibold text-sm text-[var(--text-primary)] block">
                    Direct Correspondence Email
                  </span>
                  <a
                    href={`mailto:${settings?.contactEmail || "rahmanms@bgeju.edu.bd"}`}
                    className="font-mono text-[var(--bio-teal)] hover:underline block text-sm font-medium"
                  >
                    {settings?.contactEmail || "rahmanms@bgeju.edu.bd"}
                  </a>
                  <span className="text-[var(--text-muted)] font-light">
                    Official faculty desk & research inquiries
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--bio-teal)] shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="text-xs space-y-1">
                  <span className="font-semibold text-sm text-[var(--text-primary)] block">
                    Operational Hours & Access
                  </span>
                  <p className="text-[var(--text-secondary)] font-light">
                    Sunday – Thursday: 09:00 – 17:00 BST
                    <br />
                    Friday – Saturday: Closed (Continuous automated bioreactor monitoring active)
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] text-xs text-[var(--text-muted)] leading-relaxed space-y-1">
              <strong className="text-[var(--text-primary)] block">
                Visiting & Security Protocol
              </strong>
              <p className="font-light">
                External researchers, prospective students, and industry collaborators should schedule appointments in advance via email prior to visiting the BGE department research suites.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Frequently Asked Questions (FAQPage Schema) */}
      <section className="pt-4 sm:pt-8 border-t border-[var(--border)] space-y-4 sm:space-y-6">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] font-light">
            Common questions about BTIB Lab, the Department of Biotechnology &amp; Genetic Engineering (JU BGE), and research opportunities.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {CONTACT_FAQS.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs open:border-[var(--brand-primary)]/40 transition-colors"
            >
              <summary className="flex items-center justify-between gap-3 cursor-pointer list-none text-sm font-semibold text-[var(--text-primary)]">
                <span>{faq.question}</span>
                <ChevronDown className="w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed font-light">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
