"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Plus, Trash2, UserRound, X } from "lucide-react";
import { AppShell, PageTitle } from "@/components/AppShell";
import { AppSelect } from "@/components/AppSelect";
import { DateRangePicker } from "@/components/DateRangePicker";
import { LoadingButton } from "@/components/LoadingButton";
import { TimePicker } from "@/components/TimePicker";
import { AlertPopup, FeedbackPopups } from "@/components/AppPopup";
import type { SystemUser } from "@/lib/auth/system-users";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useUi, type Lang } from "@/lib/i18n";
import {
  canEditPmJob,
  filterPmJobsByParticipant,
  filterSitesByOwner,
  getDateString,
  getScheduleDaysForSites,
  normalizeOwnerName,
  type PmJobRecord,
  type ScheduleDay,
  type SiteCatalogRecord
} from "@/lib/pm-data";
import { requestTouchesDate } from "@/lib/pm-job-plan";
import type { PmScheduleRequestRecord } from "@/lib/pm-schedule-request";
import { usePmData } from "@/lib/use-pm-data";
import { useOwnerFromUrl } from "@/lib/hooks/use-owner-from-url";
import { usePullToRefreshDisabled } from "@/lib/hooks/use-pull-to-refresh-disabled";
import { useRegisterAppRefresh } from "@/lib/hooks/use-register-app-refresh";
import {
  ALL_OWNERS_VALUE,
  buildUniqueOwnerOptions,
  isAllOwners,
  resolveActiveOwner
} from "@/lib/owner-filter";
const weekDaysByLang: Record<Lang, string[]> = {
  th: ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
};

type MonthPlan = {
  label: string;
  dateLabel: string;
  displayYear?: string;
  monthNumber: string;
  year?: number;
  yearMonth?: string;
  dayCount: number;
  leadingBlankDays: number;
  events: ScheduleDay[];
};

type NewPlanJob = {
  endDate: string;
  followers: string[];
  siteId: string;
  startDate: string;
  time: string;
};

type DisplayPlanJob = {
  id: string;
  groupKey: string;
  siteId: string;
  date: string;
  time: string;
  site: string;
  customer: string;
  followers: string[];
};

const monthLabelsByLang: Record<Lang, { long: string[]; short: string[] }> = {
  th: {
    long: ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"],
    short: ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
  },
  en: {
    long: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  }
};

function getMonthPlan(lang: Lang, pmJobs: PmJobRecord[], siteCatalog: SiteCatalogRecord[], yearMonth: string): MonthPlan {
  const { monthIndex, year } = parseYearMonth(yearMonth);
  const monthNumber = String(monthIndex + 1).padStart(2, "0");
  const normalizedYearMonth = `${year}-${monthNumber}`;
  const dayCount = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const leadingBlankDays = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const displayYear = lang === "th" ? String(year + 543) : String(year);
  const monthLabels = monthLabelsByLang[lang];
  const monthJobs = pmJobs.filter((job) => job.visitDate.startsWith(normalizedYearMonth));

  return {
    label: `${monthLabels.long[monthIndex]} ${displayYear}`,
    dateLabel: monthLabels.short[monthIndex],
    displayYear,
    monthNumber,
    year,
    yearMonth: normalizedYearMonth,
    dayCount,
    leadingBlankDays,
    events: getScheduleDaysForSites(monthJobs, siteCatalog)
  };
}

export default function SchedulePage() {
  const { lang, t } = useUi();
  const { data, error, reload } = usePmData();
  const { error: userError, userName } = useCurrentUser();
  const ownerParam = useOwnerFromUrl();
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [usersError, setUsersError] = useState("");
  const [yearMonth, setYearMonth] = useState(() => getDateString().slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<number | null>(() => Number(getDateString().slice(-2)));
  const [addingDate, setAddingDate] = useState<{ yearMonth: string; day: number; siteId?: string } | null>(null);
  const [editingJob, setEditingJob] = useState<DisplayPlanJob | null>(null);
  const [viewingJob, setViewingJob] = useState<DisplayPlanJob | null>(null);
  const [selectedOwner, setSelectedOwner] = useState("");
  const [deletingJobId, setDeletingJobId] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionTitle, setActionTitle] = useState("");
  const [actionTone, setActionTone] = useState<"error" | "success">("success");
  const activeOwner = resolveActiveOwner({ selectedOwner, ownerParam, userName });
  const showAllOwners = isAllOwners(activeOwner);
  const canManageOwnSchedule = !showAllOwners && normalizeOwnerName(activeOwner) === normalizeOwnerName(userName);
  const [handlingRequestId, setHandlingRequestId] = useState("");
  const todayDate = useMemo(() => getDateString(), []);
  const sites = useMemo(
    () => showAllOwners ? data.siteCatalog : filterSitesByOwner(data.siteCatalog, activeOwner),
    [activeOwner, data.siteCatalog, showAllOwners]
  );
  const visiblePmJobs = useMemo(
    () => showAllOwners ? data.pmJobs : filterPmJobsByParticipant(data.pmJobs, data.siteCatalog, activeOwner),
    [activeOwner, data.pmJobs, data.siteCatalog, showAllOwners]
  );
  const weekDays = weekDaysByLang[lang];
  const month = useMemo(() => getMonthPlan(lang, visiblePmJobs, data.siteCatalog, yearMonth), [data.siteCatalog, lang, visiblePmJobs, yearMonth]);
  const plannedSiteIds = useMemo(() => new Set(
    visiblePmJobs
      .filter((job) => job.visitDate.startsWith(month.yearMonth ?? yearMonth))
      .map((job) => job.siteId)
  ), [month.yearMonth, visiblePmJobs, yearMonth]);
  const allPlannedSiteIds = useMemo(() => new Set(
    data.pmJobs
      .filter((job) => job.visitDate.startsWith(month.yearMonth ?? yearMonth))
      .map((job) => job.siteId)
  ), [data.pmJobs, month.yearMonth, yearMonth]);
  const unplannedSites = useMemo(
    () => sites.filter((site) => !allPlannedSiteIds.has(site.id)),
    [allPlannedSiteIds, sites]
  );
  const ownUnplannedSites = useMemo(
    () => filterSitesByOwner(data.siteCatalog, userName).filter((site) => !allPlannedSiteIds.has(site.id)),
    [allPlannedSiteIds, data.siteCatalog, userName]
  );
  const allUnplannedSites = useMemo(
    () => data.siteCatalog.filter((site) => !allPlannedSiteIds.has(site.id)),
    [allPlannedSiteIds, data.siteCatalog]
  );
  const ownerOptions = useMemo(
    () => buildUniqueOwnerOptions(
      [userName],
      systemUsers.map((user) => user.name),
      data.siteCatalog.map((site) => site.owner)
    ),
    [data.siteCatalog, systemUsers, userName]
  );
  const days = useMemo(() => Array.from({ length: month.dayCount }, (_, index) => index + 1), [month.dayCount]);
  const selectedDate = selectedDay ? `${month.yearMonth ?? yearMonth}-${String(selectedDay).padStart(2, "0")}` : "";
  const selectedDateIsPast = Boolean(selectedDate && selectedDate < todayDate);
  const selectedJobs = useMemo(
    () => getDisplayPlanJobs(visiblePmJobs, data.siteCatalog).filter((job) => job.date === selectedDate),
    [data.siteCatalog, selectedDate, visiblePmJobs]
  );
  const pendingApprovalRequests = useMemo(
    () => data.scheduleRequests.filter((request) => (
      request.status === "pending"
      && normalizeOwnerName(request.siteOwner) === normalizeOwnerName(userName)
    )),
    [data.scheduleRequests, userName]
  );
  const selectedDateApprovalRequests = useMemo(
    () => pendingApprovalRequests.filter((request) => selectedDate && requestTouchesDate(request, selectedDate)),
    [pendingApprovalRequests, selectedDate]
  );
  const myPendingScheduleRequests = useMemo(
    () => data.scheduleRequests.filter((request) => (
      request.status === "pending"
      && normalizeOwnerName(request.requestedBy) === normalizeOwnerName(userName)
    )),
    [data.scheduleRequests, userName]
  );
  const trailingBlankDays = (7 - ((month.leadingBlankDays + month.dayCount) % 7)) % 7;
  const followersLabel = lang === "th" ? "ผู้ติดตาม" : "Followers";
  const pendingApprovalDays = useMemo(() => {
    const days = new Set<number>();

    if (!canManageOwnSchedule) {
      return days;
    }

    pendingApprovalRequests.forEach((request) => {
      for (let day = 1; day <= month.dayCount; day += 1) {
        const dayDate = `${month.yearMonth ?? yearMonth}-${String(day).padStart(2, "0")}`;

        if (requestTouchesDate(request, dayDate)) {
          days.add(day);
        }
      }
    });

    return days;
  }, [canManageOwnSchedule, month.dayCount, month.yearMonth, pendingApprovalRequests, yearMonth]);

  const loadSystemUsers = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/users", { cache: "no-store" });
      const payload = await response.json() as { users?: SystemUser[]; message?: string };

      if (!response.ok) {
        throw new Error(payload.message ?? "Cannot load users.");
      }

      setSystemUsers(payload.users ?? []);
      setUsersError("");
    } catch (loadError) {
      setUsersError(loadError instanceof Error ? loadError.message : "Cannot load users.");
    }
  }, []);

  useEffect(() => {
    void loadSystemUsers();
  }, [loadSystemUsers]);

  useRegisterAppRefresh(loadSystemUsers);
  usePullToRefreshDisabled(Boolean(addingDate || editingJob || viewingJob));

  const moveMonth = (direction: -1 | 1) => {
    setSelectedDay(1);
    setYearMonth((current) => shiftYearMonth(current, direction));
  };

  const openAddPlan = (siteId?: string) => {
    if (!canManageOwnSchedule) {
      setActionTitle(t("feedback.notice"));
      setActionTone("error");
      setActionMessage(t("schedule.onlyOwnCalendarAdd"));
      return;
    }

    if (!selectedDay || selectedDateIsPast) {
      if (selectedDateIsPast) {
        setActionTitle(t("feedback.notice"));
        setActionTone("error");
        setActionMessage(t("schedule.pastDateBlocked"));
      }
      return;
    }

    setAddingDate({ yearMonth: month.yearMonth ?? yearMonth, day: selectedDay, siteId });
  };

  const openEditPlan = (job: DisplayPlanJob) => {
    if (job.date < todayDate) {
      setViewingJob(job);
      return;
    }

    const site = data.siteCatalog.find((entry) => entry.id === job.siteId);

    if (site && !canEditPmJob(site.owner, userName)) {
      setViewingJob(job);
      return;
    }

    setEditingJob(job);
  };

  const addPlan = async (job: NewPlanJob) => {
    const response = await fetch("/api/pm-jobs", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        followers: job.followers,
        siteId: job.siteId,
        visitDate: job.startDate,
        visitEndDate: job.endDate,
        visitTime: job.time
      })
    });
    const payload = await response.json() as { message?: string; pendingApproval?: boolean };

    if (!response.ok) {
      throw new Error(payload.message ?? "Cannot add PM job.");
    }

    await reload();
    setActionTitle(t("feedback.saveSuccess"));
    setActionTone("success");
    setActionMessage(payload.pendingApproval ? t("schedule.requestSent") : t("schedule.addSuccess"));
  };

  const handleScheduleRequest = async (requestId: string, action: "approve" | "reject") => {
    setHandlingRequestId(requestId);
    setActionMessage("");

    try {
      const response = await fetch(`/api/pm-schedule-requests/${encodeURIComponent(requestId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ action })
      });
      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message ?? "Cannot update schedule request.");
      }

      await reload();
      setActionTitle(action === "approve" ? t("schedule.approveSuccess") : t("schedule.rejectSuccess"));
      setActionTone("success");
      setActionMessage(action === "approve" ? t("schedule.approveSuccessDetail") : t("schedule.rejectSuccessDetail"));
    } catch (requestError) {
      setActionTitle(t("feedback.saveFailed"));
      setActionTone("error");
      setActionMessage(requestError instanceof Error ? requestError.message : "Cannot update schedule request.");
    } finally {
      setHandlingRequestId("");
    }
  };

  const updatePlan = async (jobId: string, job: NewPlanJob) => {
    const response = await fetch(`/api/pm-jobs/${encodeURIComponent(jobId)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        planUpdate: true,
        followers: job.followers,
        siteId: job.siteId,
        visitDate: job.startDate,
        visitEndDate: job.endDate,
        visitTime: job.time
      })
    });
    const payload = await response.json() as { message?: string };

    if (!response.ok) {
      throw new Error(payload.message ?? "Cannot update PM job.");
    }

    await reload();
    setActionTitle(t("feedback.saveSuccess"));
    setActionTone("success");
    setActionMessage(t("schedule.updateSuccess"));
  };

  const deletePlan = async (jobId: string) => {
    setDeletingJobId(jobId);
    setActionMessage("");

    try {
      const response = await fetch(`/api/pm-jobs/${encodeURIComponent(jobId)}`, {
        method: "DELETE"
      });
      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(payload.message ?? "Cannot delete PM job.");
      }

      await reload();
      setActionTitle(t("feedback.deleteSuccess"));
      setActionTone("success");
      setActionMessage(t("schedule.deleteSuccess"));
      setEditingJob(null);
    } catch (error) {
      setActionTitle(t("feedback.deleteFailed"));
      setActionTone("error");
      setActionMessage(error instanceof Error ? error.message : "Cannot delete PM job.");
    } finally {
      setDeletingJobId("");
    }
  };

  return (
    <AppShell>
      <div className="schedulePage">
        <FeedbackPopups
          alertMessage={actionMessage || (error ?? userError ?? usersError)}
          alertTitle={actionMessage ? actionTitle : undefined}
          alertTone={actionMessage ? actionTone : "error"}
          alertVariant="status"
          onAlertClose={() => {
            setActionMessage("");
            setActionTitle("");
          }}
        />

        {addingDate ? (
          <AddPlanModal
            allSites={includeSiteInOptions(allUnplannedSites, data.siteCatalog, addingDate.siteId ?? "")}
            day={addingDate.day}
            initialSiteId={addingDate.siteId}
            yearMonth={addingDate.yearMonth}
            sites={includeSiteInOptions(ownUnplannedSites, data.siteCatalog, addingDate.siteId ?? "")}
            systemUsers={systemUsers}
            userName={userName}
            onClose={() => setAddingDate(null)}
            onSubmit={(siteId, time, followers, startDate, endDate) => addPlan({
              endDate,
              followers,
              siteId,
              startDate,
              time
            })}
          />
        ) : editingJob ? (
          <AddPlanModal
            allSites={includeSiteInOptions(allUnplannedSites, data.siteCatalog, editingJob.siteId)}
            day={Number(editingJob.date.slice(8, 10))}
            initialEndDate={editingJob.date}
            initialFollowers={editingJob.followers}
            initialSiteId={editingJob.siteId}
            initialTime={editingJob.time}
            mode="edit"
            yearMonth={editingJob.date.slice(0, 7)}
            sites={includeSiteInOptions(ownUnplannedSites, data.siteCatalog, editingJob.siteId)}
            systemUsers={systemUsers}
            userName={userName}
            deleting={deletingJobId === editingJob.id}
            onClose={() => setEditingJob(null)}
            onDelete={() => deletePlan(editingJob.id)}
            onSubmit={(siteId, time, followers, startDate, endDate) => updatePlan(editingJob.id, {
              endDate,
              followers,
              siteId,
              startDate,
              time
            })}
          />
        ) : viewingJob ? (
          <PlanDetailModal job={viewingJob} onClose={() => setViewingJob(null)} />
        ) : (
          <>
            <PageTitle
              title={t("schedule.title")}
              subtitle={t("schedule.subtitle")}
              actions={
                <div className="scheduleActions">
                  <label className="ownerFilter">
                    <span>{t("fields.siteOwner")}</span>
                    <AppSelect
                      className="select"
                      firstNameOnly
                      value={activeOwner}
                      onChange={(event) => setSelectedOwner(event.target.value)}
                    >
                      <option value={ALL_OWNERS_VALUE}>{t("common.all")}</option>
                      {ownerOptions.map((owner) => (
                        <option key={owner} value={owner}>{owner}</option>
                      ))}
                    </AppSelect>
                  </label>
                </div>
              }
            />
            <section className="layout">
          <article className="calendarPanel">
            <div className="calendarHead">
              <button type="button" onClick={() => moveMonth(-1)} aria-label={t("schedule.previousMonth")}>
                <ChevronLeft size={18} />
              </button>
              <h2>{month.label}</h2>
              <button type="button" onClick={() => moveMonth(1)} aria-label={t("schedule.nextMonth")}>
                <ChevronRight size={18} />
              </button>
            </div>
            {/* <div className="calendarLegend" aria-label={t("schedule.calendarLegend")}>
              <span><b className="todayLegend" />{t("common.today")}</span>
              <span><b className="pastLegend" />{t("schedule.pastDate")}</span>
            </div> */}

            <div className="weekHeader">
              {weekDays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="calendarGrid">
              {Array.from({ length: month.leadingBlankDays }, (_, index) => (
                <span className="blankCell" key={`blank-${index}`} />
              ))}
              {days.map((day) => {
                const initialJobs = month.events.find((event) => event.day === day)?.jobs ?? [];
                const dayDate = `${month.yearMonth ?? yearMonth}-${String(day).padStart(2, "0")}`;
                const dayClassName = [
                  "dayCell",
                  selectedDay === day ? "selectedDay" : "",
                  dayDate === todayDate ? "todayDay" : "",
                  dayDate < todayDate ? "pastDay" : "",
                  pendingApprovalDays.has(day) ? "pendingApprovalDay" : ""
                ].filter(Boolean).join(" ");

                return (
                  <button
                    className={dayClassName}
                    type="button"
                    key={day}
                    onClick={() => setSelectedDay(day)}
                  >
                    <strong>{day}</strong>
                    {initialJobs.length > 0 ? (
                      <span className="dayEvents">
                        {initialJobs.map((job, jobIndex) => (
                          <span className="eventPill" key={`${day}-${jobIndex}-${job}`}>{job}</span>
                        ))}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {trailingBlankDays > 0 ? (
                <span className="trailingBlock" style={{ gridColumn: `span ${trailingBlankDays}` }} />
              ) : null}
            </div>

            <section className="dayDetailCard">
              <div>
                <h3>{selectedDay ? formatDisplayDate(selectedDay, month.dateLabel, month.displayYear) : t("schedule.chooseDate")}</h3>
                {canManageOwnSchedule && selectedDateApprovalRequests.length > 0 ? (
                  <div className="scheduleApprovalList" aria-label={t("schedule.pendingApprovals")}>
                    {selectedDateApprovalRequests.map((request) => (
                      <ScheduleApprovalCard
                        key={request.id}
                        handling={handlingRequestId === request.id}
                        request={request}
                        siteCatalog={data.siteCatalog}
                        onApprove={() => void handleScheduleRequest(request.id, "approve")}
                        onReject={() => void handleScheduleRequest(request.id, "reject")}
                      />
                    ))}
                  </div>
                ) : null}
                {selectedJobs.length > 0 ? (
                  <div className="plannedList">
                    {selectedJobs.map((job) => (
                      <button className={job.date < todayDate ? "plannedItem plannedItemButton plannedItemReadOnly" : "plannedItem plannedItemButton"} type="button" key={job.groupKey} onClick={() => openEditPlan(job)}>
                        <div>
                          <strong>{job.site}</strong>
                          <span>{job.time} · {job.customer}</span>
                          {job.followers.length > 0 ? <span>{followersLabel}: {job.followers.join(", ")}</span> : null}
                        </div>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>{selectedDay ? t("schedule.noWorkToday") : t("schedule.chooseDateToAddJob")}</p>
                )}
              </div>
              {!canManageOwnSchedule && selectedDay && !selectedDateIsPast ? (
                <p className="scheduleManageHint">{t("schedule.onlyOwnCalendarAdd")}</p>
              ) : null}
              {canManageOwnSchedule && myPendingScheduleRequests.length > 0 ? (
                <p className="schedulePendingHint">
                  {lang === "th"
                    ? `ส่งคำขอลงแผนรออนุมัติ ${myPendingScheduleRequests.length} รายการ`
                    : `${myPendingScheduleRequests.length} schedule request(s) awaiting owner approval`}
                </p>
              ) : null}
              {canManageOwnSchedule && !selectedDateIsPast ? (
                <button
                  className="button primary addPlanButton"
                  type="button"
                  disabled={!selectedDay || (ownUnplannedSites.length === 0 && allUnplannedSites.length === 0)}
                  onClick={() => openAddPlan()}
                >
                  <Plus size={15} />
                  {t("schedule.addJob")}
                </button>
              ) : null}
            </section>
          </article>

          <aside className="sideCard">
            <h2>{t("schedule.unplanned")}</h2>
            <p>{unplannedSites.length} {t("schedule.siteUnit")}</p>
            <div className="unplannedList">
              {unplannedSites.map((site) => {
                const isPlanned = plannedSiteIds.has(site.id);

                return (
                  <button
                    className={isPlanned ? "unplannedItem scheduledSiteItem" : "unplannedItem"}
                    key={site.id}
                    type="button"
                    disabled={isPlanned || !selectedDay || selectedDateIsPast || !canManageOwnSchedule}
                    onClick={() => openAddPlan(site.id)}
                  >
                    <strong>{site.site}</strong>
                    <span>
                      <UserRound size={12} />
                      {site.customer}
                    </span>
                    <span>
                      <MapPin size={12} />
                      {site.province}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        </section>
          </>
        )}
      </div>
    </AppShell>
  );
}

function ScheduleApprovalCard({
  handling,
  onApprove,
  onReject,
  request,
  siteCatalog
}: {
  handling: boolean;
  onApprove: () => void;
  onReject: () => void;
  request: PmScheduleRequestRecord;
  siteCatalog: SiteCatalogRecord[];
}) {
  const { t } = useUi();
  const site = siteCatalog.find((entry) => entry.id === request.siteId);
  const dateLabel = request.visitDate === request.visitEndDate
    ? request.visitDate
    : `${request.visitDate} - ${request.visitEndDate}`;

  return (
    <article className="scheduleApprovalCard">
      <div>
        <strong>{t("schedule.pendingApprovals")}</strong>
        <p>{site?.site ?? request.siteId}</p>
        <span>
          {t("schedule.requestedBy")} {request.requestedBy} · {dateLabel} · {request.visitTime}
        </span>
        {request.followers.length > 0 ? (
          <span>{t("schedule.followers")}: {request.followers.join(", ")}</span>
        ) : null}
      </div>
      <div className="scheduleApprovalActions">
        <LoadingButton
          className="button ghost"
          loading={handling}
          loadingLabel={t("schedule.rejectingRequest")}
          type="button"
          onClick={onReject}
        >
          {t("schedule.reject")}
        </LoadingButton>
        <LoadingButton
          className="button primary"
          loading={handling}
          loadingLabel={t("schedule.approvingRequest")}
          type="button"
          onClick={onApprove}
        >
          {t("schedule.approve")}
        </LoadingButton>
      </div>
    </article>
  );
}

function PlanDetailModal({ job, onClose }: { job: DisplayPlanJob; onClose: () => void }) {
  const { t } = useUi();

  return (
    <div className="scheduleEditorPage">
      <header className="scheduleEditorHeader">
        <button aria-label={t("common.back")} className="scheduleEditorBackButton" type="button" onClick={onClose}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1>{t("schedule.jobDetailTitle")}</h1>
          <p>{job.site}</p>
        </div>
      </header>

      <div className="scheduleEditorBody">
        <div className="planDetailGrid">
          <InfoLine label={t("common.site")} value={job.site} />
          <InfoLine label={t("common.customer")} value={job.customer} />
          <InfoLine label={t("fields.date")} value={job.date} />
          <InfoLine label={t("fields.operationTime")} value={job.time} />
          <InfoLine label={t("schedule.followers")} value={job.followers.length > 0 ? job.followers.join(", ") : "-"} />
        </div>
      </div>

      <footer className="scheduleEditorFooter">
        <button className="button primary" type="button" onClick={onClose}>{t("common.close")}</button>
      </footer>
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function AddPlanModal({
  allSites,
  deleting = false,
  day,
  initialEndDate,
  initialFollowers = [],
  initialSiteId,
  initialTime = "09:00",
  mode = "add",
  yearMonth,
  sites,
  systemUsers,
  userName,
  onClose,
  onDelete,
  onSubmit
}: {
  allSites: SiteCatalogRecord[];
  deleting?: boolean;
  day: number;
  initialEndDate?: string;
  initialFollowers?: string[];
  initialSiteId?: string;
  initialTime?: string;
  mode?: "add" | "edit";
  yearMonth: string;
  sites: SiteCatalogRecord[];
  systemUsers: SystemUser[];
  userName: string;
  onClose: () => void;
  onDelete?: () => Promise<void>;
  onSubmit: (
    siteId: string,
    time: string,
    followers: string[],
    startDate: string,
    endDate: string
  ) => Promise<void>;
}) {
  const { lang, t } = useUi();
  const initialDate = `${yearMonth}-${String(day).padStart(2, "0")}`;
  const [showAllSitesInModal, setShowAllSitesInModal] = useState(false);
  const availableSites = showAllSitesInModal ? allSites : sites;
  const [siteId, setSiteId] = useState(initialSiteId ?? sites[0]?.id ?? "");
  const [time, setTime] = useState(initialTime);
  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initialEndDate ?? initialDate);
  const [followers, setFollowers] = useState<string[]>(initialFollowers);
  const [followerSelect, setFollowerSelect] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const selectedSiteId = availableSites.some((site) => site.id === siteId) ? siteId : availableSites[0]?.id ?? "";
  const selectedSite = availableSites.find((site) => site.id === selectedSiteId) ?? null;
  const needsOwnerApproval = Boolean(
    mode === "add"
    && selectedSite
    && !canEditPmJob(selectedSite.owner, userName)
  );
  const followerUsers = systemUsers.filter((user) => normalizeOwnerName(user.name) !== normalizeOwnerName(selectedSite?.owner));
  const availableFollowerUsers = followerUsers.filter((user) => !followers.includes(user.name));
  const followersLabel = lang === "th" ? "ผู้ติดตาม" : "Followers";
  const modalTitle = mode === "edit" ? t("schedule.editModalTitle") : t("schedule.addModalTitle");

  const addFollower = (name: string) => {
    if (!name) {
      return;
    }

    setFollowers((current) => {
      if (current.includes(name)) {
        return current;
      }

      return [...current, name];
    });
    setFollowerSelect("");
  };

  const removeFollower = (name: string) => {
    setFollowers((current) => current.filter((item) => item !== name));
  };

  const updateStartDate = (value: string) => {
    setStartDate(value);

    if (!value) {
      setEndDate("");
      return;
    }

    if (!endDate || endDate < value) {
      setEndDate(value);
    }
  };

  useEffect(() => {
    const pool = showAllSitesInModal ? allSites : sites;

    setSiteId((current) => (pool.some((site) => site.id === current) ? current : pool[0]?.id ?? ""));
  }, [allSites, showAllSitesInModal, sites]);

  return (
    <div className="scheduleEditorPage">
      <header className="scheduleEditorHeader">
        <button aria-label={t("common.back")} className="scheduleEditorBackButton" type="button" onClick={onClose}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1>{modalTitle}</h1>
          <p>{formatModalDate(day, yearMonth)}</p>
        </div>
      </header>

      <form
        className="scheduleEditorForm"
        onSubmit={async (event) => {
          event.preventDefault();
          setIsSaving(true);
          setSaveError("");

          try {
            await onSubmit(selectedSiteId, time, followers, startDate, endDate);
            onClose();
          } catch (error) {
            setSaveError(error instanceof Error ? error.message : "Cannot add PM job.");
            setIsSaving(false);
          }
        }}
      >
        <div className="scheduleEditorBody">
          <label className="allSitesToggle">
            <input
              type="checkbox"
              checked={showAllSitesInModal}
              onChange={(event) => setShowAllSitesInModal(event.target.checked)}
            />
            <span aria-hidden="true" />
            {t("schedule.viewAllSites")}
          </label>
          {needsOwnerApproval ? (
            <p className="scheduleApprovalHint">{t("schedule.crossOwnerHint")}</p>
          ) : null}
          <label className="label">
            {t("fields.siteSelect")}
            <AppSelect className="select" value={selectedSiteId} onChange={(event) => setSiteId(event.target.value)}>
              {availableSites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.site} - {site.customer}
                </option>
              ))}
            </AppSelect>
          </label>
          <label className="label scheduleDateRangeField">
            <span>{t("common.dateRange")}</span>
            <DateRangePicker
              endDate={endDate}
              startDate={startDate}
              onEndDateChange={setEndDate}
              onStartDateChange={updateStartDate}
            />
          </label>
          <label className="label">
            {t("fields.operationTime")}
            <TimePicker value={time} onChange={setTime} />
          </label>
          <label className="label">
            {followersLabel}
            <AppSelect
              className="select"
              value={followerSelect}
              disabled={availableFollowerUsers.length === 0}
              onChange={(event) => {
                setFollowerSelect(event.target.value);
                addFollower(event.target.value);
              }}
            >
              <option value="">{availableFollowerUsers.length > 0 ? t("schedule.selectFollower") : t("schedule.noFollowers")}</option>
              {availableFollowerUsers.map((user) => (
                <option key={user.id} value={user.name}>{user.name}</option>
              ))}
            </AppSelect>
          </label>
          {followers.length > 0 ? (
            <div className="selectedFollowers">
              {followers.map((name) => (
                <span key={name}>
                  {name}
                  <button type="button" aria-label={`${t("schedule.removeFollower")} ${name}`} onClick={() => removeFollower(name)}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <AlertPopup
          message={saveError}
          open={Boolean(saveError)}
          title={t("feedback.saveFailed")}
          tone="error"
          variant="status"
          onClose={() => setSaveError("")}
        />

        <footer className="scheduleEditorFooter">
          <div className="scheduleEditorFooterActions">
            {mode === "edit" && onDelete ? (
              <LoadingButton
                className="button danger"
                icon={<Trash2 size={15} />}
                loading={deleting}
                loadingLabel={t("schedule.deletingJob")}
                type="button"
                disabled={isSaving}
                onClick={onDelete}
              >
                {t("schedule.deleteJob")}
              </LoadingButton>
            ) : null}
            <button className="button ghost" disabled={isSaving || deleting} type="button" onClick={onClose}>{t("common.cancel")}</button>
          </div>
          <LoadingButton
            className="button primary"
            loading={isSaving}
            loadingLabel={t("common.saving")}
            type="submit"
            disabled={!selectedSiteId || deleting}
          >
            {mode === "edit" ? t("common.save") : needsOwnerApproval ? t("schedule.sendApprovalRequest") : t("schedule.addJob")}
          </LoadingButton>
        </footer>
      </form>
    </div>
  );
}

function parseYearMonth(yearMonth: string) {
  const [yearValue, monthValue] = yearMonth.split("-");
  const year = Number(yearValue);
  const month = Number(monthValue);

  return {
    monthIndex: Number.isFinite(month) ? Math.min(11, Math.max(0, month - 1)) : new Date().getMonth(),
    year: Number.isFinite(year) ? year : new Date().getFullYear()
  };
}

function shiftYearMonth(yearMonth: string, direction: -1 | 1) {
  const { monthIndex, year } = parseYearMonth(yearMonth);
  const nextDate = new Date(Date.UTC(year, monthIndex + direction, 1));

  return `${nextDate.getUTCFullYear()}-${String(nextDate.getUTCMonth() + 1).padStart(2, "0")}`;
}

function includeSiteInOptions(options: SiteCatalogRecord[], catalog: SiteCatalogRecord[], siteId: string) {
  if (options.some((site) => site.id === siteId)) {
    return options;
  }

  const currentSite = catalog.find((site) => site.id === siteId);
  return currentSite ? [currentSite, ...options] : options;
}

function getDisplayPlanJobs(pmJobs: PmJobRecord[], siteCatalog: SiteCatalogRecord[]) {
  const siteById = new Map(siteCatalog.map((site) => [site.id, site]));
  const jobs = new Map<string, DisplayPlanJob>();

  pmJobs.forEach((job) => {
    const site = siteById.get(job.siteId);

    if (!site) {
      return;
    }

    const groupKey = `${job.siteId}:${job.visitDate}:${job.visitTime}`;
    const displayJob = jobs.get(groupKey) ?? {
      id: job.id,
      groupKey,
      siteId: job.siteId,
      date: job.visitDate,
      time: job.visitTime,
      site: site.site,
      customer: site.customer,
      followers: []
    };

    if (normalizeOwnerName(job.owner) !== normalizeOwnerName(site.owner) && !displayJob.followers.includes(job.owner)) {
      displayJob.followers.push(job.owner);
    }

    jobs.set(groupKey, displayJob);
  });

  return Array.from(jobs.values()).sort((first, second) => (
    first.date.localeCompare(second.date) || first.time.localeCompare(second.time) || first.site.localeCompare(second.site)
  ));
}

function formatDisplayDate(day: number, monthLabel: string, displayYear?: string) {
  return `${String(day).padStart(2, "0")} ${monthLabel} ${displayYear ?? ""}`.trim();
}

function formatModalDate(day: number, yearMonth: string) {
  const { monthIndex, year } = parseYearMonth(yearMonth);

  return `${String(day).padStart(2, "0")}/${String(monthIndex + 1).padStart(2, "0")}/${year}`;
}
