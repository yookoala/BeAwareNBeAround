import { useEffect, useRef } from 'react';
import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { useLingui } from '@lingui/react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SubViewLayout from '../components/SubViewLayout';
import { LanguageMenu } from '../components/LanguageMenu';
import usePageBodyClass from '../hooks/usePageBodyClass';
import { getResourceLinks } from '../data/resourceLinks';
import { APP_LOCALES } from '../i18n/setup';
import { navigateWithViewTransition } from '../utils/viewTransition';
import '../styles/resource.css';

const EFHK_CONTACT_EMAIL = 'efhksec@epilepsy.org.hk';

function resolveLocaleParam(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  const match = Object.keys(APP_LOCALES).find((code) => code.toLowerCase() === normalized);
  return match ?? null;
}

export default function ResourceLegalPage({ variant, language, onLanguageChange }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { i18n } = useLingui();
  usePageBodyClass('page-resource');

  const appliedLangParamRef = useRef(null);
  const requestedLang = resolveLocaleParam(searchParams.get('lang'));

  useEffect(() => {
    if (!requestedLang || appliedLangParamRef.current === requestedLang) {
      return;
    }
    appliedLangParamRef.current = requestedLang;
    if (requestedLang !== language && typeof onLanguageChange === 'function') {
      onLanguageChange(requestedLang);
    }
  }, [requestedLang, language, onLanguageChange]);

  const activeLocale = language || i18n.locale;
  const links = getResourceLinks(activeLocale);

  const isPrivacy = variant === 'privacy';
  const title = isPrivacy
    ? t({ id: 'resource.legal.privacy.title', message: 'Application Privacy Policy' })
    : t({ id: 'resource.legal.terms.title', message: 'Application Terms of Service' });

  return (
    <SubViewLayout
      title={title}
      onBack={() => navigateWithViewTransition(navigate, '/resource', 'vt-slide-out-right')}
      action={(
        <LanguageMenu
          language={activeLocale}
          onLanguageChange={onLanguageChange}
          compact
        />
      )}
      containerId={isPrivacy ? 'resourcePrivacyContainer' : 'resourceTermsContainer'}
    >
      <article className="resource-legal-card">
        {isPrivacy ? (
          <>
            <p className="resource-legal-meta">
              {t({
                id: 'resource.legal.privacy.operator',
                message: 'Epilepsy Foundation of Hong Kong (EFHK) · EFHK Epilepsy Toolkit (Be Aware n\' Be Around)',
              })}
            </p>

            <div className="resource-legal-callout">
              <p>
                <Trans id="resource.legal.privacy.v1Callout">
                  <strong>Privacy-First Design:</strong> This application does not require user accounts and collects no personal health records. Any emergency seizure video you record stays strictly on your own device and is <strong>never uploaded to EFHK servers</strong>.
                </Trans>
              </p>
            </div>

            <h2>{t({ id: 'resource.legal.privacy.s1Title', message: '1. Scope & Overview' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S1Body',
                message: 'This Privacy Policy explains how the EFHK Epilepsy Toolkit web application and Progressive Web App (PWA), operated by the Epilepsy Foundation of Hong Kong ("EFHK", "we", "us"), handles information when you use its seizure first-aid guide (C.A.R.E.), Emergency Mode, offline audio guidance, and EFHK resource links.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.privacy.v1S2Title', message: '2. Emergency Mode Camera, Video & Offline Audio' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S2Body',
                message: 'If you choose to record a seizure video in Emergency Mode to show a doctor, the video is captured via your device camera and stays strictly in temporary browser memory on your device until you explicitly download or share it through your device\'s share sheet. Recorded videos are never uploaded to EFHK or any external server. Built-in first-aid voice guidance audio and application assets are cached locally by the PWA service worker so they remain available offline.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.privacy.v1S3Title', message: '3. Anonymous Usage & Click Counter Analytics' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S3Body',
                message: 'To measure the reach of EFHK\'s public seizure first-aid education, opening the application and tapping the First Aid C.A.R.E. guidance buttons send a lightweight request to EFHK\'s counter service (epilepsy.org.hk/counter/). This service records the page URL, button action identifier, a randomly generated anonymous browser installation ID (stored in your browser\'s localStorage), IP address, browser User-Agent, and timestamp. No personal health information or video files are ever included. The counter honors browser Do Not Track (DNT) and Global Privacy Control (Sec-GPC) signals to opt out of visit logging.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.privacy.v1S4Title', message: '4. Third-Party Embeds & External Links' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S4Body',
                message: 'The First Aid page embeds an educational animation hosted on YouTube (Google), and the Resource view links to external websites including epilepsy.org.hk, Facebook, Instagram, and Linktree. Loading embedded media or following external links is subject to the privacy policies and cookie practices of those third-party providers.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.privacy.v1S5Title', message: '5. Local Browser Data Control & Your Rights' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S5Body',
                message: 'Because this application stores only an anonymous installation ID and offline PWA cache locally in your browser, you may clear your browser site data or uninstall the PWA at any time to remove all locally stored files. For inquiries or requests under Hong Kong\'s Personal Data (Privacy) Ordinance (Cap. 486), please contact EFHK using the details below.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.privacy.v1S6Title', message: '6. Policy Updates & Prevailing Language' })}</h2>
            <p>
              {t({
                id: 'resource.legal.privacy.v1S6Body',
                message: 'EFHK may update this Privacy Policy from time to time to reflect feature updates or legal requirements. This Privacy Policy is provided in Traditional Chinese, Simplified Chinese, and English; in the event of any inconsistency or discrepancy between the English and Chinese versions, the English version shall prevail.',
              })}
            </p>
          </>
        ) : (
          <>
            <p className="resource-legal-meta">
              {t({
                id: 'resource.legal.terms.operator',
                message: 'Epilepsy Foundation of Hong Kong (EFHK) · EFHK Epilepsy Toolkit (Be Aware n\' Be Around)',
              })}
            </p>

            <div className="resource-legal-callout resource-legal-callout--warning">
              <p>
                <Trans id="resource.legal.terms.v1Callout">
                  <strong>Important Medical &amp; Emergency Notice:</strong> This application is for educational and public seizure first-aid guidance purposes only. It is <strong>not a medical device</strong> and does not replace professional medical advice or emergency services. In a medical emergency, <strong>call 999 (Hong Kong)</strong> or your local emergency number immediately.
                </Trans>
              </p>
            </div>

            <h2>{t({ id: 'resource.legal.terms.s1Title', message: '1. Acceptance of Terms' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.s1Body',
                message: 'By accessing, installing, or using the EFHK Epilepsy Toolkit ("Be Aware n\' Be Around") web application and Progressive Web App (PWA) provided by the Epilepsy Foundation of Hong Kong ("EFHK"), you agree to be bound by these Terms of Service. If you do not agree, please discontinue use of the application.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.terms.s2Title', message: '2. About the Application & Intended Use' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.v1S2Body',
                message: 'EFHK is a non-profit charitable organization in Hong Kong dedicated to supporting people with epilepsy, their caregivers, and public education. This free application provides seizure first-aid education (C.A.R.E.), Emergency Mode tools (seizure timer, offline looping voice reminders, emergency call shortcut, and local seizure video capture), and EFHK resource links.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.terms.s3Title', message: '3. Medical Disclaimer' })}</h2>
            <ul>
              <li>
                <Trans id="resource.legal.terms.v1S3NoAdvice">
                  <strong>No Medical Advice:</strong> All text, audio prompts, and animations in this application are provided for general educational and seizure first-aid awareness only. Nothing in this application constitutes medical advice, diagnosis, or treatment, or creates a doctor–patient relationship.
                </Trans>
              </li>
              <li>
                <Trans id="resource.legal.terms.s3Consult">
                  <strong>Consult Qualified Professionals:</strong> Always seek the advice of your neurologist, physician, or other qualified healthcare provider regarding diagnosis, medication changes, or seizure action plans.
                </Trans>
              </li>
              <li>
                <Trans id="resource.legal.terms.s3Emergency">
                  <strong>Emergencies:</strong> Never delay seeking emergency medical help because of this application. Call 999 (in Hong Kong) or your local emergency service immediately if a seizure lasts over 5 minutes, repeats without full recovery, involves injury, occurs in water, involves pregnancy or breathing difficulty, is a first-time seizure, or whenever you are in doubt.
                </Trans>
              </li>
            </ul>

            <h2>{t({ id: 'resource.legal.terms.v1S4Title', message: '4. User Responsibilities' })}</h2>
            <ul>
              <li>
                <Trans id="resource.legal.terms.s4Video">
                  <strong>Respectful Video Capture:</strong> If you use Emergency Mode to record a seizure video for medical consultation, please respect the dignity, consent, and privacy of the individual and share recordings only with appropriate caregivers or healthcare professionals.
                </Trans>
              </li>
              <li>
                <Trans id="resource.legal.terms.v1S4Device">
                  <strong>Device &amp; Audio Readiness:</strong> You are responsible for maintaining your device battery, audio volume, and browser permissions needed for camera capture and offline playback.
                </Trans>
              </li>
            </ul>

            <h2>{t({ id: 'resource.legal.terms.s5Title', message: '5. Third-Party Services & External Links' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.v1S5Body',
                message: 'Embedded YouTube videos and external links (including EFHK social media channels and Linktree) are provided for convenience; EFHK does not control and is not responsible for the availability, security, or content of third-party platforms.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.terms.s6Title', message: '6. Intellectual Property & Permitted Use' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.s6Body',
                message: 'Unless otherwise stated, the EFHK name, logo, first-aid educational copy, voice recordings, and design materials are owned by or licensed to the Epilepsy Foundation of Hong Kong. You are granted a limited, non-exclusive, revocable right to use the application for personal, caregiving, and non-commercial educational purposes. Unauthorized commercial exploitation, modification for misrepresentation, or redistribution of EFHK branding is prohibited.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.terms.s7Title', message: '7. Disclaimer of Warranties & Limitation of Liability' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.v1S7Body',
                message: 'This application is provided free of charge on an "as is" and "as available" basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, or uninterrupted operation. To the fullest extent permitted by applicable law, EFHK, its directors, staff, volunteers, and contributors shall not be liable for any direct, indirect, incidental, special, or consequential damages or medical outcomes arising from your use of or inability to use the application.',
              })}
            </p>

            <h2>{t({ id: 'resource.legal.terms.s8Title', message: '8. Modifications, Governing Law & Prevailing Language' })}</h2>
            <p>
              {t({
                id: 'resource.legal.terms.s8Body',
                message: 'EFHK may update these Terms of Service or modify or discontinue features of the application at any time. Continued use after changes take effect constitutes acceptance of the revised Terms. These Terms are governed by and construed in accordance with the laws of the Hong Kong Special Administrative Region. These Terms are provided in Traditional Chinese, Simplified Chinese, and English; in the event of any inconsistency or discrepancy between the English and Chinese versions, the English version shall prevail.',
              })}
            </p>
          </>
        )}

        <h2>{t({ id: 'resource.legal.contactTitle', message: 'Contact Us' })}</h2>
        <p>
          {t({
            id: 'resource.legal.contactIntro',
            message: 'If you have any questions regarding this document or the EFHK Epilepsy Toolkit, please contact the Epilepsy Foundation of Hong Kong:',
          })}
        </p>
        <ul className="resource-legal-contact-list">
          <li>
            <strong>{t({ id: 'resource.legal.emailLabel', message: 'Email:' })}</strong>{' '}
            <a href={`mailto:${EFHK_CONTACT_EMAIL}`}>{EFHK_CONTACT_EMAIL}</a>
          </li>
          <li>
            <strong>{t({ id: 'resource.legal.websiteLabel', message: 'Website:' })}</strong>{' '}
            <a href={links.contact} target="_blank" rel="noopener noreferrer">
              {t({ id: 'resource.legal.contactPageLink', message: 'Epilepsy Foundation of Hong Kong — Contact Us' })}
            </a>
          </li>
        </ul>
      </article>
    </SubViewLayout>
  );
}
