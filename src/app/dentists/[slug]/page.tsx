import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  Clock,
  Globe,
  Languages,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  UserRound,
  Wallet,
} from "lucide-react";
import { getApprovedVideo } from "@/server/videos";
import { AvailabilityNote, SampleBadge, UnverifiedTag, VerificationBadge } from "@/components/practice/badges";
import { PracticeMap } from "@/components/practice/practice-map";
import { Photo } from "@/components/marketing/photo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/section";
import { siteConfig } from "@/config/site";
import { getServiceIcon } from "@/content/services";
import { DAYS, formatRanges } from "@/lib/hours";
import { getPracticeProfile, type PracticeProfile } from "@/server/practices";

export async function generateMetadata({ params }: PageProps<"/dentists/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const practice = await getPracticeProfile(slug);
  if (!practice) return { title: "Practice not found" };
  const loc = practice.locations[0];
  return {
    title: `${practice.practiceName}${loc ? ` · ${loc.city}, NV` : ""}`,
    description: practice.description ?? undefined,
    // Keep fictional development practices out of search engines.
    robots: practice.isSampleData ? { index: false, follow: false } : undefined,
  };
}

// No Suspense wrapper here on purpose: an unknown practice must return a real 404 status.
export default function PracticePage({ params }: PageProps<"/dentists/[slug]">) {
  return <PracticeProfileView params={params} />;
}

async function PracticeProfileView({ params }: { params: PageProps<"/dentists/[slug]">["params"] }) {
  const { slug } = await params;
  const practice = await getPracticeProfile(slug);
  const video = practice ? await getApprovedVideo(practice.id) : null;
  if (!practice) notFound();

  const primary = practice.locations[0];
  const telHref = practice.phone ? `tel:+1${practice.phone.replace(/\D/g, "")}` : null;
  const requestHref = `/find-a-dentist?practice=${practice.slug}${primary ? `&zip=${primary.zip}` : ""}`;
  const paused = practice.status === "PAUSED";
  const fullAddress = (l: PracticeProfile["locations"][number]) =>
    `${l.addressLine1}${l.addressLine2 ? `, ${l.addressLine2}` : ""}, ${l.city}, ${l.state} ${l.zip}`;

  return (
    <>
      {/* Header */}
      <section className="bg-sky pt-8 pb-12 md:pb-16">
        <Container>
          <nav aria-label="Breadcrumb" className="text-sm">
            <Link href={primary ? `/dentists?zip=${primary.zip}` : "/dentists"} className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-navy">
              <ArrowLeft className="size-4" aria-hidden="true" /> Back to dentists near {primary?.city ?? "you"}
            </Link>
          </nav>
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="flex flex-wrap gap-2">
                {practice.isSampleData && <SampleBadge />}
                <VerificationBadge status={practice.verificationStatus} />
              </div>
              <h1 className="mt-4 text-4xl leading-tight font-extrabold md:text-5xl">{practice.practiceName}</h1>
              {primary && (
                <p className="mt-3 flex items-start gap-2 text-lg text-ink-muted">
                  <MapPin className="mt-1 size-5 shrink-0 text-brand-600" aria-hidden="true" /> {fullAddress(primary)}
                </p>
              )}
              {primary && <AvailabilityNote status={primary.availability} className="mt-3" />}
            </div>
            <div className="flex flex-wrap gap-3">
              {telHref && (
                <Button asChild variant="outline" size="lg">
                  <a href={telHref}>
                    <Phone aria-hidden="true" /> {practice.phone}
                  </a>
                </Button>
              )}
              {!paused && (
                <Button asChild size="lg">
                  <Link href={requestHref}>
                    <CalendarCheck aria-hidden="true" /> Request an appointment
                  </Link>
                </Button>
              )}
            </div>
          </div>
          {paused && (
            <p className="mt-6 rounded-2xl bg-warning-bg p-4 text-sm font-semibold text-warning ring-1 ring-warning/20" role="status">
              This practice has paused new patient requests for now. <Link href="/dentists" className="underline">Browse other dentists</Link>.
            </p>
          )}
        </Container>
      </section>

      {/* Photos */}
      <Container className="-mt-6 md:-mt-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3, 4].map((i) => {
            const src = primary?.photoUrls[i] ?? null;
            const subjects = ["Reception area", "Treatment room", "Team photo", "Office exterior", "Waiting room"];
            return (
              <Photo
                key={i}
                photo={{ src, alt: `${practice.practiceName}: ${subjects[i]}`, subject: subjects[i] }}
                className={
                  i === 0 ? "col-span-2 aspect-[16/10] md:row-span-2 md:aspect-auto" : i > 2 ? "hidden aspect-[4/3] md:block" : "aspect-[4/3]"
                }
                sizes="(min-width: 768px) 25vw, 50vw"
              />
            );
          })}
        </div>
      </Container>

      <Container className="grid grid-cols-1 gap-10 py-12 md:py-16 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-12">
          {/* About */}
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="text-2xl font-extrabold">
              About the practice
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-ink">{practice.description ?? "This practice hasn't added a description yet."}</p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-navy">
              {practice.languages.length > 0 && (
                <li className="inline-flex items-center gap-2">
                  <Languages className="size-4 text-brand-600" aria-hidden="true" /> {practice.languages.join(", ")}
                </li>
              )}
              {practice.acceptsSelfPay && (
                <li className="inline-flex items-center gap-2">
                  <Wallet className="size-4 text-brand-600" aria-hidden="true" /> Self-pay patients welcome
                </li>
              )}
              {practice.offersMembershipPlan && (
                <li className="inline-flex items-center gap-2">
                  <ShieldCheck className="size-4 text-brand-600" aria-hidden="true" /> In-office savings plan
                </li>
              )}
              {primary?.offersEmergencyVisits && (
                <li className="inline-flex items-center gap-2">
                  <Siren className="size-4 text-brand-600" aria-hidden="true" /> Emergency visits offered
                </li>
              )}
            </ul>
          </section>

          {video && (
            <section aria-labelledby="video-title">
              <h2 id="video-title" className="text-2xl font-extrabold">
                Meet the practice
              </h2>
              <video controls preload="metadata" playsInline className="mt-4 aspect-video w-full rounded-card bg-navy" src={`/api/videos/${video.id}`}>
                Your browser can&apos;t play this video.
              </video>
              <p className="mt-2 text-sm text-ink-muted">Video provided by the practice.</p>
            </section>
          )}

          {/* Dentists & credentials */}
          <section aria-labelledby="team-title">
            <h2 id="team-title" className="text-2xl font-extrabold">
              Dentists &amp; credentials
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {practice.providers.map((p) => (
                <li key={p.id}>
                  <Card className="flex h-full items-start gap-4 p-5">
                    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 text-navy">
                      <UserRound className="size-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-extrabold text-navy">
                        {p.fullName}
                        {p.credentials ? `, ${p.credentials}` : ""}
                      </p>
                      {p.specialty && <p className="text-sm text-ink-muted">{p.specialty}</p>}
                      <p className="mt-2 text-xs font-semibold">
                        {p.verificationStatus === "VERIFIED" ? (
                          <span className="text-teal-700">
                            {p.licenseState} license verified
                            {p.verifiedAt ? ` · ${p.verifiedAt.toLocaleDateString("en-US", { month: "short", year: "numeric" })}` : ""}
                          </span>
                        ) : (
                          <span className="text-warning">License not yet verified by {siteConfig.name}</span>
                        )}
                      </p>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            {practice.isSampleData && (
              <p className="mt-3 text-xs text-ink-muted">These people are fictional. Sample “verified” labels are for testing only.</p>
            )}
          </section>

          {/* Services */}
          <section aria-labelledby="services-title">
            <h2 id="services-title" className="text-2xl font-extrabold">
              Services
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {practice.services.map(({ service, confirmedAt }) => {
                const Icon = getServiceIcon(service.slug);
                return (
                  <li key={service.slug} className="flex items-center gap-3 rounded-2xl border border-line p-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky text-brand-600">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-bold text-navy">
                      {service.name}
                      {!confirmedAt && <UnverifiedTag />}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Insurance */}
          <section aria-labelledby="insurance-title">
            <h2 id="insurance-title" className="text-2xl font-extrabold">
              Insurance
            </h2>
            {practice.insurance.length === 0 ? (
              <p className="mt-4 text-ink-muted">This practice hasn&apos;t listed the insurance plans it works with yet.</p>
            ) : (
              <ul className="mt-5 divide-y divide-line rounded-2xl border border-line">
                {practice.insurance.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                    <span className="font-semibold text-navy">{i.insurancePlan.name}</span>
                    <span className="text-sm">
                      {i.verificationStatus === "VERIFIED" && i.confirmedAt ? (
                        <span className="text-teal-700">
                          {i.participation === "IN_NETWORK" ? "In network" : "Accepted (out of network)"} · confirmed{" "}
                          {i.confirmedAt.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                        </span>
                      ) : (
                        <span className="text-warning">Reported by practice, not yet confirmed</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm text-ink-muted">Coverage can change. Always confirm your benefits with the office and your insurer before your visit.</p>
          </section>

          {/* All locations */}
          {practice.locations.length > 1 && (
            <section aria-labelledby="locations-title">
              <h2 id="locations-title" className="text-2xl font-extrabold">
                Office locations
              </h2>
              <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {practice.locations.map((l) => (
                  <li key={l.id}>
                    <Card className="h-full p-5">
                      <p className="flex items-center gap-2 font-extrabold text-navy">
                        <Building2 className="size-5 text-brand-600" aria-hidden="true" /> {l.name ?? (l.isPrimary ? "Main office" : "Office")}
                      </p>
                      <p className="mt-2 text-sm text-ink">{fullAddress(l)}</p>
                      <AvailabilityNote status={l.availability} className="mt-2" />
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start" aria-label="Contact and hours">
          <Card className="p-6">
            <h2 className="text-lg font-extrabold">Contact</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {telHref && (
                <li className="flex items-center gap-2.5">
                  <Phone className="size-4 text-brand-600" aria-hidden="true" />
                  <a href={telHref} className="font-semibold text-navy hover:underline">
                    {practice.phone}
                  </a>
                </li>
              )}
              {practice.email && (
                <li className="flex items-center gap-2.5">
                  <Mail className="size-4 text-brand-600" aria-hidden="true" />
                  <a href={`mailto:${practice.email}`} className="font-semibold text-navy hover:underline">
                    {practice.email}
                  </a>
                </li>
              )}
              {practice.website && (
                <li className="flex items-center gap-2.5">
                  <Globe className="size-4 text-brand-600" aria-hidden="true" />
                  <a href={practice.website} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy hover:underline">
                    Practice website
                  </a>
                </li>
              )}
            </ul>

            <h3 className="mt-6 flex items-center gap-2 text-base font-extrabold">
              <Clock className="size-4 text-brand-600" aria-hidden="true" /> Office hours
            </h3>
            {primary?.hours ? (
              <table className="mt-3 w-full text-sm">
                <caption className="sr-only">Weekly office hours</caption>
                <tbody>
                  {DAYS.map((d) => (
                    <tr key={d.key} className="border-b border-line/60 last:border-0">
                      <th scope="row" className="py-1.5 text-left font-semibold text-navy">
                        {d.label}
                      </th>
                      <td className="py-1.5 text-right text-ink">{formatRanges(primary.hours?.[d.key])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">Hours not provided yet. Please call the office.</p>
            )}

            {!paused && (
              <Button asChild size="lg" className="mt-6 w-full">
                <Link href={requestHref}>
                  Request an appointment <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            )}
            <p className="mt-3 text-center text-xs text-ink-muted">Free for patients. Nothing is shared without your permission.</p>
          </Card>

          {primary && <PracticeMap address={fullAddress(primary)} label={practice.practiceName} />}
        </aside>
      </Container>
    </>
  );
}
