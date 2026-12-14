"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  UserRound,
  X
} from "lucide-react";
import { AppShell, PageTitle, SearchControl } from "@/components/AppShell";
import { LoadingButton } from "@/components/LoadingButton";
import { SiteLocationFields } from "@/components/SiteLocationPicker";
import { AppSelect } from "@/components/AppSelect";
import { SearchableSelect } from "@/components/SearchableSelect";
import { FormDateInput } from "@/components/FormDateInput";
import { AlertPopup, FeedbackPopups, type AlertTone } from "@/components/AppPopup";
import { Pagination } from "@/components/Pagination";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import type { SystemUser } from "@/lib/auth/system-users";
import { useUi } from "@/lib/i18n";
import { localizeLabel } from "@/lib/localize-label";
import { paginate } from "@/lib/pagination";
import {
  defaultPmChecklistConfig,
  emptySiteChecklistConfig,
  normalizePmChecklistConfig,
  readSitePmChecklistConfig,
  type PmChecklistConfig,
  type PmChecklistKey,
  writeSitePmChecklistConfig
} from "@/lib/pm-checklist-config";
import { validateSiteForm } from "@/lib/site-form-validation";
import {
  checklistTabs,
  diagChecks,
  diagDevices,
  environmentMain,
  environmentPower,
  environmentSecurity,
  serverChecklist,
  storageChecklist,
  switchChecklist,
  synapseSystem,
  type DiagCheck
} from "@/lib/pm-checklist-data";
import {
  filterSitesByOwner,
  getContractCount,
  getSiteContractItems,
  OPERATING_SYSTEM_OPTIONS,
  getVisitCountForPmCycle,
  type SiteCatalogRecord,
  type SiteContractDetails,
  type SiteContractItem
} from "@/lib/pm-data";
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
import { syncContractDetailsPmScores } from "@/lib/site-pm-score";
import { mergeProvinceOptions } from "@/lib/thai-provinces";
import { mergeRegionOptions, resolveRegionForProvince } from "@/lib/thai-province-region";
import {
  emptySiteContactEntry,
  normalizeSiteContactList,
  readSiteContacts,
  syncLegacyContactColumns,
  type SiteContactEntry
} from "@/lib/site-contacts";
import {
  normalizeSiteLocation,
  readSiteLocation,
  writeSiteLocationToContractDetails
} from "@/lib/site-location";
type SiteTab = "customer" | "contract" | "synapse" | "server" | "switch" | "storage" | "environment" | "diag";
type InspectionTab = PmChecklistKey;

const tabs: { id: SiteTab; labelKey?: string; label: string }[] = [
  { id: "customer", labelKey: "sites.customerTab", label: "ข้อมูลลูกค้า" },
  { id: "contract", labelKey: "sites.contractTab", label: "ข้อมูลสัญญา" },
  ...checklistTabs.map((tab) => ({ id: tab.key, label: tab.title }))
];

const inspectionTabs = tabs.filter((tab): tab is { id: InspectionTab; labelKey?: string; label: string } => (
  tab.id !== "customer" && tab.id !== "contract"
));

const defaultDiagValues: Record<DiagCheck, boolean> = {
  cleaning: true,
  availability: true,
  abnormal: false,
  repaired: false
};

type DiagSet = {
  id: number;
  rows: Record<string, Record<DiagCheck, boolean>>;
};

function createDiagSet(id: number): DiagSet {
  return {
    id,
    rows: Object.fromEntries(
      diagDevices.map((device) => [
        device,
        { ...defaultDiagValues }
      ])
    ) as Record<string, Record<DiagCheck, boolean>>
  };
}

const checklistItemsByInspectionTab: Record<InspectionTab, string[]> = {
  synapse: [...synapseSystem],
  server: serverChecklist,
  switch: switchChecklist,
  storage: storageChecklist,
  environment: [...environmentMain, ...environmentPower, ...environmentSecurity],
  diag: []
};

const primaryChecklistSectionByTab: Partial<Record<InspectionTab, string>> = {
  synapse: "synapseSystem",
  server: "serverChecklist",
  switch: "switchChecklist",
  storage: "storageChecklist",
  environment: "environmentMain"
};

const monthOptions = [
  { value: "01", th: "มกราคม", en: "January" },
  { value: "02", th: "กุมภาพันธ์", en: "February" },
  { value: "03", th: "มีนาคม", en: "March" },
  { value: "04", th: "เมษายน", en: "April" },
  { value: "05", th: "พฤษภาคม", en: "May" },
  { value: "06", th: "มิถุนายน", en: "June" },
  { value: "07", th: "กรกฎาคม", en: "July" },
  { value: "08", th: "สิงหาคม", en: "August" },
  { value: "09", th: "กันยายน", en: "September" },
  { value: "10", th: "ตุลาคม", en: "October" },
  { value: "11", th: "พฤศจิกายน", en: "November" },
  { value: "12", th: "ธันวาคม", en: "December" }
];

const emptySite: SiteCatalogRecord = {
  id: "",
  site: "",
  customer: "",
  contact: "",
  phone: "",
  province: "",
  region: "",
  owner: "",
  contract: "",
  contractDetails: {},
  address: "",
  department: "",
  email: ""
};

function createEmptySiteDraft(): SiteCatalogRecord {
  return { ...emptySite, contractDetails: {} };
}

function createEmptySiteLocation() {
  return { latitude: "", longitude: "" };
}

function resolveSelectedChecklistItems(config: PmChecklistConfig): Record<InspectionTab, string[]> {
  return inspectionTabs.reduce((items, tab) => {
    const defaultItems = checklistItemsByInspectionTab[tab.id].filter((item) => {
      const removedItems = Object.values(config.removedDefaultItemsBySection[tab.id] ?? {}).flat();
      return !removedItems.includes(item);
    });
    const sectionItems = Object.values(config.customItemsBySection[tab.id] ?? {}).flat();
    const legacyItems = config.customItems[tab.id] ?? [];
    const allItems = [...defaultItems, ...sectionItems, ...legacyItems];
    const savedItems = config.selectedItems[tab.id];
    items[tab.id] = savedItems ? allItems.filter((item) => savedItems.includes(item)) : allItems;
    return items;
  }, {} as Record<InspectionTab, string[]>);
}

function readCustomItemsBySection(config: PmChecklistConfig) {
  const customItemsBySection = { ...config.customItemsBySection };

  inspectionTabs.forEach((tab) => {
    const legacyItems = config.customItems[tab.id] ?? [];
    const primarySection = primaryChecklistSectionByTab[tab.id];

    if (legacyItems.length > 0 && primarySection) {
      customItemsBySection[tab.id] = {
        ...(customItemsBySection[tab.id] ?? {}),
        [primarySection]: [...new Set([
          ...(customItemsBySection[tab.id]?.[primarySection] ?? []),
          ...legacyItems
        ])]
      };
    }
  });

  return customItemsBySection;
}

function emptyContractItem(): SiteContractItem {
  return {
    contractNumber: "",
    projectName: "",
    pmCycle: "ครึ่งปี",
    visitCount: "2",
    visitMonths: []
  };
}

function normalizeContractItems(contractNumber: string, contractDetails: SiteContractDetails) {
  const siteLike = { contract: contractNumber, contractDetails };
  return getSiteContractItems(siteLike).map((contract) => ({
    ...emptyContractItem(),
    ...contract,
    visitMonths: Array.isArray(contract.visitMonths) ? contract.visitMonths : []
  }));
}

function writeContractDetailsRoot(contractDetails: SiteContractDetails, contracts: SiteContractItem[]) {
  const primaryContract = contracts[0] ?? emptyContractItem();

  return {
    ...contractDetails,
    checklistConfig: primaryContract.checklistConfig ?? contractDetails.checklistConfig,
    contractCount: String(Math.min(6, Math.max(1, contracts.length))),
    contractEndDate: primaryContract.contractEndDate ?? "",
    contractNote: primaryContract.contractNote ?? "",
    contractNumber: primaryContract.contractNumber ?? "",
    contractStartDate: primaryContract.contractStartDate ?? "",
    contracts,
    pmCycle: primaryContract.pmCycle ?? "ครึ่งปี",
    operatingSystem: primaryContract.operatingSystem ?? "",
    projectName: primaryContract.projectName ?? "",
    visitCount: primaryContract.visitCount ?? "",
    visitMonths: primaryContract.visitMonths ?? [],
    pmScore: primaryContract.pmScore,
    pmScoreBreakdown: primaryContract.pmScoreBreakdown
  };
}

function defaultContractChecklistConfig() {
  return normalizePmChecklistConfig(defaultPmChecklistConfig);
}

function newContractSlotChecklistConfig(mode: "add" | "edit") {
  return mode === "add" ? emptySiteChecklistConfig() : defaultContractChecklistConfig();
}

function resolveModalChecklistConfig(
  mode: "add" | "edit",
  siteId: string,
  contractDetails: SiteContractDetails,
  contractNumber: string,
  contractIndex: number
) {
  if (mode === "add") {
    const contracts = normalizeContractItems(contractNumber, contractDetails);
    const contractConfig = contracts[contractIndex]?.checklistConfig;

    if (contractConfig) {
      return normalizePmChecklistConfig(contractConfig);
    }

    return emptySiteChecklistConfig();
  }

  return readContractChecklistConfig(siteId, contractDetails, contractNumber, contractIndex);
}

function buildChecklistConfig({
  customChecklistItemsBySection,
  diagMonitorCounts,
  inspectionSetCounts,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  selectedChecklistItems,
  selectedInspectionTabs
}: {
  customChecklistItemsBySection: PmChecklistConfig["customItemsBySection"];
  diagMonitorCounts: PmChecklistConfig["diagMonitorCounts"];
  inspectionSetCounts: PmChecklistConfig["setCounts"];
  itemLabelsBySection: PmChecklistConfig["itemLabelsBySection"];
  removedDefaultItemsBySection: PmChecklistConfig["removedDefaultItemsBySection"];
  selectedChecklistItems: PmChecklistConfig["selectedItems"];
  selectedInspectionTabs: PmChecklistConfig["selectedTabs"];
}) {
  return normalizePmChecklistConfig({
    customItems: {},
    customItemsBySection: customChecklistItemsBySection,
    diagMonitorCounts,
    itemLabelsBySection,
    removedDefaultItemsBySection,
    selectedItems: selectedChecklistItems,
    selectedTabs: selectedInspectionTabs,
    setCounts: inspectionSetCounts
  });
}

function readContractChecklistConfig(siteId: string, contractDetails: SiteContractDetails, contractNumber: string, contractIndex: number) {
  const contracts = normalizeContractItems(contractNumber, contractDetails);
  const boundedIndex = Math.min(Math.max(contractIndex, 0), Math.max(contracts.length - 1, 0));
  const contractConfig = contracts[boundedIndex]?.checklistConfig;

  if (contractConfig) {
    return normalizePmChecklistConfig(contractConfig);
  }

  if (boundedIndex === 0 && contractDetails.checklistConfig) {
    return normalizePmChecklistConfig(contractDetails.checklistConfig);
  }

  if (boundedIndex === 0) {
    return readSitePmChecklistConfig(siteId);
  }

  return defaultContractChecklistConfig();
}

const SITES_PAGE_SIZE = 10;

export default function SitesPage() {
  const { t } = useUi();
  const { data, error, reload } = usePmData();
  const { userName } = useCurrentUser();
  const ownerParam = useOwnerFromUrl();
  const sites = data.siteCatalog;
  const regions = data.regions;
  const provinces = data.provinces;
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [usersError, setUsersError] = useState("");
  const [modalSite, setModalSite] = useState<SiteCatalogRecord | null>(null);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [query, setQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState("");
  const [siteStatusFilter, setSiteStatusFilter] = useState("");
  const [selectedOwner, setSelectedOwner] = useState("");
  const activeOwner = resolveActiveOwner({ selectedOwner, ownerParam, userName });
  const showAllOwners = isAllOwners(activeOwner);
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionTitle, setActionTitle] = useState("");
  const [actionTone, setActionTone] = useState<AlertTone>("success");

  const showActionFeedback = useCallback((title: string, message: string, tone: AlertTone) => {
    setActionTitle(title);
    setActionMessage(message);
    setActionTone(tone);
  }, []);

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
  usePullToRefreshDisabled(Boolean(modalSite));

  const ownerOptions = useMemo(
    () => buildUniqueOwnerOptions(
      [userName],
      systemUsers.map((user) => user.name),
      sites.map((site) => site.owner)
    ),
    [sites, systemUsers, userName]
  );

  const filteredSites = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const ownerFilteredSites = showAllOwners ? sites : filterSitesByOwner(sites, activeOwner);

    return ownerFilteredSites.filter((site) => {
      const isActiveSite = site.owner.trim().length > 0;
      const searchableText = `${site.site} ${site.customer} ${site.province} ${site.owner} ${site.phone}`.toLowerCase();
      const matchesQuery = normalizedQuery ? searchableText.includes(normalizedQuery) : true;
      const matchesRegion = regionFilter ? site.region === regionFilter : true;
      const matchesStatus = siteStatusFilter
        ? siteStatusFilter === "active" ? isActiveSite : !isActiveSite
        : true;

      return matchesQuery && matchesRegion && matchesStatus;
    });
  }, [activeOwner, query, regionFilter, showAllOwners, siteStatusFilter, sites]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPage(1);
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [activeOwner, query, regionFilter, siteStatusFilter]);

  const pagination = useMemo(
    () => paginate(filteredSites, page, SITES_PAGE_SIZE),
    [filteredSites, page]
  );

  const goToPage = useCallback((nextPage: number) => {
    setPage(nextPage);
    window.requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  const openAdd = () => {
    setModalMode("add");
    setModalSite(createEmptySiteDraft());
  };

  const openEdit = (site: SiteCatalogRecord) => {
    setModalMode("edit");
    setModalSite(site);
  };

  return (
    <AppShell>
      <div className="sitesPage">
        <FeedbackPopups
          alertMessage={actionMessage || (error ?? usersError)}
          alertTitle={actionMessage ? actionTitle : undefined}
          alertTone={actionMessage ? actionTone : "error"}
          alertVariant="status"
          onAlertClose={() => {
            setActionMessage("");
            setActionTitle("");
          }}
        />

        {modalSite ? (
          <SiteModal
            key={modalMode === "add" ? "site-modal-add" : `site-modal-${modalSite.id}`}
            mode={modalMode}
            site={modalSite}
            provinces={provinces}
            regions={regions}
            systemUsers={systemUsers}
            onClose={() => setModalSite(null)}
            onFeedback={showActionFeedback}
            onSaved={reload}
          />
        ) : (
          <>
            <PageTitle
              title={t("sites.title")}
              subtitle={`${filteredSites.length} ${t("sites.countSubtitle")}`}
              actions={
                <button className="button primary" type="button" onClick={openAdd}>
                  <Plus size={16} />
                  {t("sites.addSite")}
                </button>
              }
            />

            <section className="toolbar">
              <SearchControl placeholder={t("sites.searchPlaceholder")} value={query} onChange={setQuery} />
              <AppSelect className="select" value={regionFilter} onChange={(event) => setRegionFilter(event.target.value)}>
                <option value="">{t("sites.allRegions")}</option>
                {regions.map((region) => (
                  <option key={region} value={region}>{region}</option>
                ))}
              </AppSelect>
              <AppSelect className="select" value={siteStatusFilter} onChange={(event) => setSiteStatusFilter(event.target.value)}>
                <option value="">{t("sites.allStatuses")}</option>
                <option value="active">{t("common.active")}</option>
                <option value="inactive">{t("common.inactive")}</option>
              </AppSelect>
              <AppSelect
                aria-label={t("fields.siteOwner")}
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
            </section>

            <div ref={listTopRef} />

            <section className="rows">
              {pagination.items.length > 0 ? pagination.items.map((site) => {
                const isActiveSite = site.owner.trim().length > 0;

                return (
                  <button className="siteRow" key={site.id} type="button" onClick={() => openEdit(site)}>
                    <div>
                      <strong>{site.site}</strong>
                      <span className={`statusPill ${isActiveSite ? "success" : "warning"}`}>
                        {isActiveSite ? t("common.active") : t("common.inactive")}
                      </span>
                    </div>
                    <small>
                      <UserRound size={13} /> {site.customer}
                      <span>{t("common.phonePrefix")} {site.phone}</span>
                      <span>{t("common.provincePrefix")} {site.province}</span>
                      <span>{t("common.ownerPrefix")}: {site.owner || "-"}</span>
                    </small>
                    <ChevronRight size={18} />
                  </button>
                );
              }) : <EmptyState message={t("sites.noSites")} />}
            </section>

            <Pagination
              className="paginationBarBottom"
              endIndex={pagination.endIndex}
              page={pagination.page}
              startIndex={pagination.startIndex}
              totalItems={pagination.totalItems}
              totalPages={pagination.totalPages}
              onPageChange={goToPage}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}

function SiteModal({
  mode,
  site,
  provinces,
  regions,
  systemUsers,
  onClose,
  onFeedback,
  onSaved
}: {
  mode: "add" | "edit";
  site: SiteCatalogRecord;
  provinces: string[];
  regions: string[];
  systemUsers: SystemUser[];
  onClose: () => void;
  onFeedback: (title: string, message: string, tone: AlertTone) => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useUi();
  const [activeTab, setActiveTab] = useState<SiteTab>("customer");
  const [selectedOwner, setSelectedOwner] = useState(site.owner);
  const [siteName, setSiteName] = useState(site.site);
  const regionOptions = useMemo(() => mergeRegionOptions(regions), [regions]);
  const [province, setProvince] = useState(site.province);
  const [region, setRegion] = useState(() => (
    site.province ? resolveRegionForProvince(site.province, mergeRegionOptions(regions)) : site.region
  ));
  const [contacts, setContacts] = useState<SiteContactEntry[]>(() => (
    mode === "add" ? [emptySiteContactEntry()] : readSiteContacts(site)
  ));
  const [siteLocation, setSiteLocation] = useState(() => (
    mode === "add" ? createEmptySiteLocation() : readSiteLocation(site)
  ));
  const [contractNumber, setContractNumber] = useState(() => (mode === "add" ? "" : site.contract));
  const [contractDetails, setContractDetails] = useState<SiteContractDetails>(() => (
    mode === "add" ? {} : (site.contractDetails ?? {})
  ));
  const [selectedContractIndex, setSelectedContractIndex] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [saveErrorTitle, setSaveErrorTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const initialChecklistConfig = mode === "add"
    ? emptySiteChecklistConfig()
    : readContractChecklistConfig(site.id, site.contractDetails ?? {}, site.contract, 0);
  const [selectedInspectionTabs, setSelectedInspectionTabs] = useState<InspectionTab[]>(() => initialChecklistConfig.selectedTabs);
  const [inspectionSetCounts, setInspectionSetCounts] = useState(() => initialChecklistConfig.setCounts);
  const [selectedChecklistItems, setSelectedChecklistItems] = useState(() => resolveSelectedChecklistItems(initialChecklistConfig));
  const [customChecklistItemsBySection, setCustomChecklistItemsBySection] = useState(() => readCustomItemsBySection(initialChecklistConfig));
  const [diagMonitorCounts, setDiagMonitorCounts] = useState(() => initialChecklistConfig.diagMonitorCounts);
  const [itemLabelsBySection, setItemLabelsBySection] = useState(() => initialChecklistConfig.itemLabelsBySection);
  const [removedDefaultItemsBySection, setRemovedDefaultItemsBySection] = useState(() => initialChecklistConfig.removedDefaultItemsBySection);
  const title = mode === "add" ? t("sites.addModalTitle") : t("sites.editModalTitle");
  const contractCount = getContractCount(contractDetails);
  const contractItems = useMemo(() => normalizeContractItems(contractNumber, contractDetails), [contractDetails, contractNumber]);
  const selectedContract = contractItems[Math.min(selectedContractIndex, contractItems.length - 1)] ?? emptyContractItem();
  const visibleTabs = useMemo(() => (
    tabs.filter((tab) => tab.id === "customer" || tab.id === "contract" || selectedInspectionTabs.includes(tab.id as InspectionTab))
  ), [selectedInspectionTabs]);

  useEffect(() => {
    if (mode === "add") {
      return;
    }

    setSelectedOwner(site.owner);
    setSiteName(site.site);
    setProvince(site.province);
    setRegion(site.province ? resolveRegionForProvince(site.province, regionOptions) : site.region);
    setContacts(readSiteContacts(site));
    setSiteLocation(readSiteLocation(site));
    setContractNumber(site.contract);
    setContractDetails(site.contractDetails ?? {});
  }, [mode, regionOptions, site]);

  const updateProvince = useCallback((value: string) => {
    setProvince(value);
    setRegion(resolveRegionForProvince(value, regionOptions));
  }, [regionOptions]);

  const applyChecklistConfig = useCallback((config: PmChecklistConfig) => {
    const normalizedConfig = normalizePmChecklistConfig(config);

    setSelectedInspectionTabs(normalizedConfig.selectedTabs);
    setInspectionSetCounts(normalizedConfig.setCounts);
    setSelectedChecklistItems(resolveSelectedChecklistItems(normalizedConfig));
    setCustomChecklistItemsBySection(readCustomItemsBySection(normalizedConfig));
    setDiagMonitorCounts(normalizedConfig.diagMonitorCounts);
    setItemLabelsBySection(normalizedConfig.itemLabelsBySection);
    setRemovedDefaultItemsBySection(normalizedConfig.removedDefaultItemsBySection);
  }, []);

  const getCurrentChecklistConfig = useCallback(() => (
    buildChecklistConfig({
      customChecklistItemsBySection,
      diagMonitorCounts,
      inspectionSetCounts,
      itemLabelsBySection,
      removedDefaultItemsBySection,
      selectedChecklistItems,
      selectedInspectionTabs
    })
  ), [customChecklistItemsBySection, diagMonitorCounts, inspectionSetCounts, itemLabelsBySection, removedDefaultItemsBySection, selectedChecklistItems, selectedInspectionTabs]);

  const updateContractCount = useCallback((count: number) => {
    const nextCount = Math.min(6, Math.max(1, count));
    const currentChecklistConfig = getCurrentChecklistConfig();
    const currentContracts = normalizeContractItems(contractNumber, contractDetails).map((contract, index) => (
      index === selectedContractIndex ? { ...contract, checklistConfig: currentChecklistConfig } : contract
    ));
    const nextContracts = Array.from({ length: nextCount }, (_, index) => (
      currentContracts[index] ?? { ...emptyContractItem(), checklistConfig: newContractSlotChecklistConfig(mode) }
    ));
    const nextSelectedContractIndex = Math.min(selectedContractIndex, nextCount - 1);
    const nextContractDetails = writeContractDetailsRoot(contractDetails, nextContracts);

    setContractDetails(nextContractDetails);
    setContractNumber(nextContracts[0]?.contractNumber ?? "");
    setSelectedContractIndex(nextSelectedContractIndex);
    applyChecklistConfig(resolveModalChecklistConfig(mode, site.id, nextContractDetails, nextContracts[0]?.contractNumber ?? "", nextSelectedContractIndex));
  }, [applyChecklistConfig, contractDetails, contractNumber, getCurrentChecklistConfig, mode, selectedContractIndex, site.id]);

  const updateSelectedContract = useCallback((updates: Partial<SiteContractItem>) => {
    const currentChecklistConfig = getCurrentChecklistConfig();
    const currentContracts = normalizeContractItems(contractNumber, contractDetails);
    const nextContracts = currentContracts.map((contract, index) => (
      index === selectedContractIndex ? { ...contract, ...updates, checklistConfig: currentChecklistConfig } : contract
    ));

    setContractDetails(writeContractDetailsRoot(contractDetails, nextContracts));

    if (selectedContractIndex === 0 && "contractNumber" in updates) {
      setContractNumber(updates.contractNumber ?? "");
    }
  }, [contractDetails, contractNumber, getCurrentChecklistConfig, selectedContractIndex]);

  const selectContractIndex = useCallback((nextIndex: number) => {
    const boundedNextIndex = Math.min(Math.max(nextIndex, 0), contractCount - 1);
    const currentChecklistConfig = getCurrentChecklistConfig();
    const currentContracts = normalizeContractItems(contractNumber, contractDetails);
    const nextContracts = currentContracts.map((contract, index) => (
      index === selectedContractIndex ? { ...contract, checklistConfig: currentChecklistConfig } : contract
    ));
    const nextContractDetails = writeContractDetailsRoot(contractDetails, nextContracts);
    const nextChecklistConfig = resolveModalChecklistConfig(mode, site.id, nextContractDetails, nextContracts[0]?.contractNumber ?? contractNumber, boundedNextIndex);

    setContractDetails(nextContractDetails);
    setSelectedContractIndex(boundedNextIndex);
    applyChecklistConfig(nextChecklistConfig);
    setActiveTab((current) => (
      current === "customer" || current === "contract" || nextChecklistConfig.selectedTabs.includes(current as InspectionTab)
        ? current
        : "contract"
    ));
  }, [applyChecklistConfig, contractCount, contractDetails, contractNumber, getCurrentChecklistConfig, mode, selectedContractIndex, site.id]);

  const formatValidationError = useCallback((failure: Extract<ReturnType<typeof validateSiteForm>, { ok: false }>) => {
    let fieldLabel = t(failure.fieldLabelKey as "fields.siteName");

    if (failure.contactIndex !== undefined) {
      fieldLabel = `${t("sites.contactSetTitle").replace("{n}", String(failure.contactIndex + 1))}: ${fieldLabel}`;
    }

    if (failure.contractIndex !== undefined) {
      fieldLabel = `${t("sites.contractAt").replace("{n}", String(failure.contractIndex + 1))}: ${fieldLabel}`;
    }

    return t("sites.validationField").replace("{field}", fieldLabel);
  }, [t]);

  const toggleInspectionTab = useCallback((tabId: InspectionTab, checked: boolean) => {
    setSelectedInspectionTabs((current) => {
      if (checked) {
        return current.includes(tabId) ? current : [...current, tabId];
      }

      return current.filter((item) => item !== tabId);
    });

    setActiveTab((current) => (!checked && current === tabId ? "contract" : current));
  }, []);

  const addInspectionSet = useCallback((tabId: InspectionTab) => {
    setInspectionSetCounts((current) => ({
      ...current,
      [tabId]: current[tabId] + 1
    }));
  }, []);

  const toggleChecklistItem = useCallback((tabId: InspectionTab, item: string, checked: boolean) => {
    setSelectedChecklistItems((current) => {
      const currentItems = current[tabId] ?? [];
      return {
        ...current,
        [tabId]: checked
          ? currentItems.includes(item) ? currentItems : [...currentItems, item]
          : currentItems.filter((currentItem) => currentItem !== item)
      };
    });
  }, []);

  const addCustomChecklistItem = useCallback((tabId: InspectionTab, sectionId: string, item: string) => {
    const trimmedItem = item.trim();

    if (!trimmedItem) {
      return;
    }

    setCustomChecklistItemsBySection((current) => {
      const currentSections = current[tabId] ?? {};
      const currentItems = currentSections[sectionId] ?? [];
      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: currentItems.includes(trimmedItem) ? currentItems : [...currentItems, trimmedItem]
        }
      };
    });

    setSelectedChecklistItems((current) => {
      const currentItems = current[tabId] ?? [];
      return {
        ...current,
        [tabId]: currentItems.includes(trimmedItem) ? currentItems : [...currentItems, trimmedItem]
      };
    });
  }, []);

  const removeCustomChecklistItem = useCallback((tabId: InspectionTab, sectionId: string, item: string) => {
    setCustomChecklistItemsBySection((current) => {
      const currentSections = current[tabId] ?? {};

      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: (currentSections[sectionId] ?? []).filter((currentItem) => currentItem !== item)
        }
      };
    });

    setSelectedChecklistItems((current) => ({
      ...current,
      [tabId]: (current[tabId] ?? []).filter((currentItem) => currentItem !== item)
    }));
  }, []);

  const updateCustomChecklistItem = useCallback((tabId: InspectionTab, sectionId: string, item: string, nextItem: string) => {
    const trimmedItem = nextItem.trim();

    if (!trimmedItem || trimmedItem === item) {
      return;
    }

    setCustomChecklistItemsBySection((current) => {
      const currentSections = current[tabId] ?? {};
      const currentItems = currentSections[sectionId] ?? [];

      if (currentItems.some((currentItem) => currentItem !== item && currentItem === trimmedItem)) {
        return current;
      }

      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: currentItems.map((currentItem) => (currentItem === item ? trimmedItem : currentItem))
        }
      };
    });

    setSelectedChecklistItems((current) => {
      const nextItems = (current[tabId] ?? []).map((currentItem) => (currentItem === item ? trimmedItem : currentItem));
      return {
        ...current,
        [tabId]: Array.from(new Set(nextItems))
      };
    });
  }, []);

  const updateDefaultChecklistItem = useCallback((tabId: InspectionTab, sectionId: string, item: string, nextItem: string) => {
    const trimmedItem = nextItem.trim();

    if (!trimmedItem || trimmedItem === item) {
      return;
    }

    setItemLabelsBySection((current) => {
      const currentSections = current[tabId] ?? {};
      const currentItems = currentSections[sectionId] ?? {};

      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: {
            ...currentItems,
            [item]: trimmedItem
          }
        }
      };
    });
  }, []);

  const removeDefaultChecklistItem = useCallback((tabId: InspectionTab, sectionId: string, item: string) => {
    setItemLabelsBySection((current) => {
      const currentSections = current[tabId] ?? {};
      const currentLabels = { ...(currentSections[sectionId] ?? {}) };

      if (item in currentLabels) {
        delete currentLabels[item];
      }

      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: currentLabels
        }
      };
    });

    setRemovedDefaultItemsBySection((current) => {
      const currentSections = current[tabId] ?? {};
      const currentItems = currentSections[sectionId] ?? [];

      if (currentItems.includes(item)) {
        return current;
      }

      return {
        ...current,
        [tabId]: {
          ...currentSections,
          [sectionId]: [...currentItems, item]
        }
      };
    });

    setSelectedChecklistItems((current) => ({
      ...current,
      [tabId]: (current[tabId] ?? []).filter((currentItem) => currentItem !== item)
    }));
  }, []);

  const updateDiagMonitorCount = useCallback((setId: number, count: 1 | 2) => {
    setDiagMonitorCounts((current) => ({
      ...current,
      [setId]: count
    }));
  }, []);

  const updateContact = useCallback((index: number, updates: Partial<SiteContactEntry>) => {
    setContacts((current) => current.map((entry, entryIndex) => (
      entryIndex === index ? { ...entry, ...updates } : entry
    )));
  }, []);

  const addContact = useCallback(() => {
    setContacts((current) => [...current, emptySiteContactEntry()]);
  }, []);

  const removeContact = useCallback((index: number) => {
    setContacts((current) => (
      current.length <= 1 ? current : current.filter((_, entryIndex) => entryIndex !== index)
    ));
  }, []);

  const saveChecklistConfig = async () => {
    setIsSaving(true);
    setSaveError("");
    setSaveErrorTitle("");

    try {
      const currentChecklistConfig = getCurrentChecklistConfig();
      const currentContracts = normalizeContractItems(contractNumber, contractDetails).map((contract, index) => (
        index === selectedContractIndex ? { ...contract, checklistConfig: currentChecklistConfig } : contract
      ));
      const validation = validateSiteForm({
        siteName,
        province,
        region,
        owner: selectedOwner,
        siteLocation,
        contacts,
        contracts: currentContracts
      });

      if (!validation.ok) {
        setSaveErrorTitle(t("sites.validationRequiredTitle"));
        setSaveError(formatValidationError(validation));
        setActiveTab(validation.tab);
        return;
      }

      const contractsWithChecklistConfig = currentContracts;
      const normalizedContracts = contractsWithChecklistConfig.map((contract) => {
        const pmCycle = contract.pmCycle ?? "ครึ่งปี";
        const visitCount = getVisitCountForPmCycle(pmCycle);

        return {
          ...contract,
          pmCycle,
          visitCount: visitCount ? String(visitCount) : contract.visitCount,
          visitMonths: (contract.visitMonths ?? []).slice(0, visitCount || undefined)
        };
      });
      const normalizedContractsWithConfigs = normalizedContracts.map((contract, index) => ({
        ...contract,
        checklistConfig: normalizePmChecklistConfig(
          contract.checklistConfig ?? (index === 0 ? contractDetails.checklistConfig ?? readSitePmChecklistConfig(site.id) : defaultContractChecklistConfig())
        )
      }));
      const primaryChecklistConfig = normalizePmChecklistConfig(normalizedContractsWithConfigs[0]?.checklistConfig);
      const normalizedSiteContacts = normalizeSiteContactList(contacts);
      const legacyContactColumns = syncLegacyContactColumns(normalizedSiteContacts);
      const normalizedContractDetailsWithList = syncContractDetailsPmScores(
        writeSiteLocationToContractDetails(
          {
            ...writeContractDetailsRoot(contractDetails, normalizedContractsWithConfigs),
            checklistConfig: primaryChecklistConfig,
            siteContacts: normalizedSiteContacts
          },
          normalizeSiteLocation(siteLocation)
        ),
        normalizedContractsWithConfigs[0]?.contractNumber ?? contractNumber
      );
      const normalizedContractNumber = normalizedContractsWithConfigs[0]?.contractNumber ?? contractNumber;

      writeSitePmChecklistConfig(site.id, primaryChecklistConfig);

      if (site.id) {
        const response = await fetch(`/api/sites/${encodeURIComponent(site.id)}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ...legacyContactColumns,
            contract: normalizedContractNumber,
            contractDetails: normalizedContractDetailsWithList,
            customer: siteName.trim(),
            owner: selectedOwner,
            province,
            region,
            site: siteName
          })
        });
        const payload = await response.json() as { message?: string };

        if (!response.ok) {
          setSaveErrorTitle(t("feedback.saveFailed"));
          setSaveError(payload.message ?? "Cannot update site owner.");
          return;
        }
      }

      await onSaved();
      onFeedback(t("feedback.saveSuccess"), t("sites.saveSuccess"), "success");
      onClose();
    } catch (error) {
      setSaveErrorTitle(t("feedback.saveFailed"));
      setSaveError(error instanceof Error ? error.message : "Cannot save site.");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteSite = async () => {
    setIsDeleting(true);
    setSaveError("");
    setSaveErrorTitle("");

    try {
      const response = await fetch(`/api/sites/${encodeURIComponent(site.id)}`, {
        method: "DELETE"
      });
      const payload = await response.json() as { message?: string };

      if (!response.ok) {
        setSaveErrorTitle(t("feedback.deleteFailed"));
        setSaveError(payload.message ?? "Cannot delete site.");
        setIsDeleting(false);
        return;
      }

      await onSaved();
      onFeedback(t("feedback.deleteSuccess"), t("sites.deleteSuccess"), "success");
      onClose();
    } catch (error) {
      setSaveErrorTitle(t("feedback.deleteFailed"));
      setSaveError(error instanceof Error ? error.message : "Cannot delete site.");
      setIsDeleting(false);
    }
  };

  const content = useMemo(() => {
    switch (activeTab) {
      case "customer":
        return (
          <CustomerTab
            contacts={contacts}
            contractCount={contractCount}
            province={province}
            provinceOptions={provinces}
            region={region}
            selectedOwner={selectedOwner}
            siteName={siteName}
            systemUsers={systemUsers}
            onAddContact={addContact}
            onContactChange={updateContact}
            onContractCountChange={updateContractCount}
            onOwnerChange={setSelectedOwner}
            onLocationChange={setSiteLocation}
            onProvinceChange={updateProvince}
            onRemoveContact={removeContact}
            onSiteNameChange={setSiteName}
          />
        );
      case "contract":
        return (
          <ContractTab
            contract={selectedContract}
            contractCount={contractCount}
            selectedContractIndex={selectedContractIndex}
            onContractChange={updateSelectedContract}
            onSelectedContractIndexChange={selectContractIndex}
            selectedInspectionTabs={selectedInspectionTabs}
            onToggleInspectionTab={toggleInspectionTab}
          />
        );
      case "synapse":
        return <SynapseTab customItemsBySection={customChecklistItemsBySection.synapse ?? {}} itemLabelsBySection={itemLabelsBySection.synapse ?? {}} removedDefaultItemsBySection={removedDefaultItemsBySection.synapse ?? {}} setCount={inspectionSetCounts.synapse} selectedItems={selectedChecklistItems.synapse} onToggleItem={(item, checked) => toggleChecklistItem("synapse", item, checked)} onAddCustomItem={(sectionId, item) => addCustomChecklistItem("synapse", sectionId, item)} onRemoveCustomItem={(sectionId, item) => removeCustomChecklistItem("synapse", sectionId, item)} onUpdateCustomItem={(sectionId, item, nextItem) => updateCustomChecklistItem("synapse", sectionId, item, nextItem)} onUpdateDefaultItem={(sectionId, item, nextItem) => updateDefaultChecklistItem("synapse", sectionId, item, nextItem)} onRemoveDefaultItem={(sectionId, item) => removeDefaultChecklistItem("synapse", sectionId, item)} onAddSet={() => addInspectionSet("synapse")} />;
      case "server":
        return <DeviceTab title="SERVER" sectionId="serverChecklist" fields={["Location", "Manufacturer", "Host Name", "Model", "S/N or S/T", "IP Address", "ESX Version", "MT"]} checklistTitle="SERVER CHECKLIST" checklist={serverChecklist} addLabel={t("sites.addDeviceSet").replace("{device}", "Server")} customItemsBySection={customChecklistItemsBySection.server ?? {}} itemLabelsBySection={itemLabelsBySection.server ?? {}} removedDefaultItemsBySection={removedDefaultItemsBySection.server ?? {}} setCount={inspectionSetCounts.server} selectedItems={selectedChecklistItems.server} onToggleItem={(item, checked) => toggleChecklistItem("server", item, checked)} onAddCustomItem={(sectionId, item) => addCustomChecklistItem("server", sectionId, item)} onRemoveCustomItem={(sectionId, item) => removeCustomChecklistItem("server", sectionId, item)} onUpdateCustomItem={(sectionId, item, nextItem) => updateCustomChecklistItem("server", sectionId, item, nextItem)} onUpdateDefaultItem={(sectionId, item, nextItem) => updateDefaultChecklistItem("server", sectionId, item, nextItem)} onRemoveDefaultItem={(sectionId, item) => removeDefaultChecklistItem("server", sectionId, item)} onAddSet={() => addInspectionSet("server")} />;
      case "switch":
        return <DeviceTab title="SWITCH" sectionId="switchChecklist" fields={["Customer Name", "Location", "Brand", "Model", "S/N", "Host Name", "IP Address"]} checklistTitle="SWITCH CHECKLIST" checklist={switchChecklist} addLabel={t("sites.addDeviceSet").replace("{device}", "Switch")} customItemsBySection={customChecklistItemsBySection.switch ?? {}} itemLabelsBySection={itemLabelsBySection.switch ?? {}} removedDefaultItemsBySection={removedDefaultItemsBySection.switch ?? {}} setCount={inspectionSetCounts.switch} selectedItems={selectedChecklistItems.switch} onToggleItem={(item, checked) => toggleChecklistItem("switch", item, checked)} onAddCustomItem={(sectionId, item) => addCustomChecklistItem("switch", sectionId, item)} onRemoveCustomItem={(sectionId, item) => removeCustomChecklistItem("switch", sectionId, item)} onUpdateCustomItem={(sectionId, item, nextItem) => updateCustomChecklistItem("switch", sectionId, item, nextItem)} onUpdateDefaultItem={(sectionId, item, nextItem) => updateDefaultChecklistItem("switch", sectionId, item, nextItem)} onRemoveDefaultItem={(sectionId, item) => removeDefaultChecklistItem("switch", sectionId, item)} onAddSet={() => addInspectionSet("switch")} />;
      case "storage":
        return <DeviceTab title="STORAGE" sectionId="storageChecklist" fields={["Customer Name", "Location", "Model", "Manufacturer", "S/N or S/T", "MT"]} checklistTitle="STORAGE CHECKLIST" checklist={storageChecklist} addLabel={t("sites.addDeviceSet").replace("{device}", "Storage")} customItemsBySection={customChecklistItemsBySection.storage ?? {}} itemLabelsBySection={itemLabelsBySection.storage ?? {}} removedDefaultItemsBySection={removedDefaultItemsBySection.storage ?? {}} setCount={inspectionSetCounts.storage} selectedItems={selectedChecklistItems.storage} onToggleItem={(item, checked) => toggleChecklistItem("storage", item, checked)} onAddCustomItem={(sectionId, item) => addCustomChecklistItem("storage", sectionId, item)} onRemoveCustomItem={(sectionId, item) => removeCustomChecklistItem("storage", sectionId, item)} onUpdateCustomItem={(sectionId, item, nextItem) => updateCustomChecklistItem("storage", sectionId, item, nextItem)} onUpdateDefaultItem={(sectionId, item, nextItem) => updateDefaultChecklistItem("storage", sectionId, item, nextItem)} onRemoveDefaultItem={(sectionId, item) => removeDefaultChecklistItem("storage", sectionId, item)} onAddSet={() => addInspectionSet("storage")} />;
      case "environment":
        return <EnvironmentTab customItemsBySection={customChecklistItemsBySection.environment ?? {}} itemLabelsBySection={itemLabelsBySection.environment ?? {}} removedDefaultItemsBySection={removedDefaultItemsBySection.environment ?? {}} setCount={inspectionSetCounts.environment} selectedItems={selectedChecklistItems.environment} onToggleItem={(item, checked) => toggleChecklistItem("environment", item, checked)} onAddCustomItem={(sectionId, item) => addCustomChecklistItem("environment", sectionId, item)} onRemoveCustomItem={(sectionId, item) => removeCustomChecklistItem("environment", sectionId, item)} onUpdateCustomItem={(sectionId, item, nextItem) => updateCustomChecklistItem("environment", sectionId, item, nextItem)} onUpdateDefaultItem={(sectionId, item, nextItem) => updateDefaultChecklistItem("environment", sectionId, item, nextItem)} onRemoveDefaultItem={(sectionId, item) => removeDefaultChecklistItem("environment", sectionId, item)} onAddSet={() => addInspectionSet("environment")} />;
      case "diag":
        return <DiagTab monitorCounts={diagMonitorCounts} setCount={inspectionSetCounts.diag} onAddSet={() => addInspectionSet("diag")} onMonitorCountChange={updateDiagMonitorCount} />;
      default:
        return null;
    }
  }, [activeTab, addContact, addCustomChecklistItem, addInspectionSet, contacts, contractCount, customChecklistItemsBySection, diagMonitorCounts, inspectionSetCounts, itemLabelsBySection, province, provinces, region, regionOptions, removeContact, removeCustomChecklistItem, removeDefaultChecklistItem, removedDefaultItemsBySection, selectContractIndex, selectedChecklistItems, selectedContract, selectedContractIndex, selectedInspectionTabs, selectedOwner, siteName, systemUsers, t, toggleChecklistItem, toggleInspectionTab, updateContact, updateContractCount, updateCustomChecklistItem, updateDefaultChecklistItem, updateDiagMonitorCount, updateProvince, updateSelectedContract]);

  return (
    <div className="siteEditorPage">
      <header className="siteEditorHeader">
        <button aria-label={t("common.back")} className="siteEditorBackButton" type="button" onClick={onClose}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1>
            <Building2 size={20} />
            {title}
          </h1>
          {site.site ? <p>{site.site}</p> : null}
        </div>
      </header>

      <nav aria-label="Site form tabs" className="tabs">
        {visibleTabs.map((tab) => (
          <button
            className={activeTab === tab.id ? "activeTab" : "tab"}
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.labelKey ? t(tab.labelKey) : tab.label}
          </button>
        ))}
      </nav>

      <div className="siteEditorBody">{content}</div>

      <FeedbackPopups
        loading={isSaving || isDeleting}
        loadingMessage={isDeleting ? t("sites.deletingSite") : t("sites.saveSite")}
      />

      <AlertPopup
        message={saveError}
        open={Boolean(saveError)}
        title={saveErrorTitle || t("feedback.saveFailed")}
        tone="error"
        variant="status"
        onClose={() => {
          setSaveError("");
          setSaveErrorTitle("");
        }}
      />

      <SiteDeleteConfirmPopup
        isDeleting={isDeleting}
        open={showDeleteConfirm}
        siteName={site.site}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={deleteSite}
      />

      {!showDeleteConfirm ? (
      <footer className="siteEditorFooter">
        <div className="siteEditorFooterActions">
          <button className="button ghost" type="button" onClick={onClose}>{t("common.cancel")}</button>
          {mode === "edit" && (
            <button
              className="button danger"
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isDeleting}
            >
              <Trash2 size={16} />
              {t("sites.deleteSite")}
            </button>
          )}
        </div>
        <LoadingButton
          className="button primary"
          icon={<Save size={16} />}
          loading={isSaving}
          loadingLabel={t("common.saving")}
          type="button"
          disabled={isDeleting}
          onClick={saveChecklistConfig}
        >
          {t("sites.saveSite")}
        </LoadingButton>
      </footer>
      ) : null}
    </div>
  );
}

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

function ChecklistItemConfirmPopup({
  action,
  itemLabel,
  onCancel,
  onConfirm
}: {
  action: "edit" | "delete" | null;
  itemLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useUi();
  const isClient = useIsClient();
  useBodyScrollLock(Boolean(action));

  if (!action || !isClient) {
    return null;
  }

  const title = action === "edit"
    ? t("sites.confirmEditChecklistTitle")
    : t("sites.confirmDeleteChecklistTitle");
  const message = (action === "edit"
    ? t("sites.confirmEditChecklistMessage")
    : t("sites.confirmDeleteChecklistMessage")).replace("{item}", itemLabel);
  const confirmLabel = action === "edit"
    ? t("sites.saveChecklistEdit")
    : t("sites.deleteChecklistItem");

  return createPortal(
    <div aria-labelledby="checklist-confirm-title" aria-modal="true" className="siteDeleteConfirmOverlay" role="dialog">
      <button
        aria-label={t("common.cancel")}
        className="siteDeleteConfirmBackdrop"
        type="button"
        onClick={onCancel}
      />
      <div className="siteDeleteConfirmDialog">
        <header className="siteDeleteConfirmHeader">
          <div>
            <h3 id="checklist-confirm-title">{title}</h3>
            {itemLabel ? <p className="siteDeleteConfirmSubtitle">{itemLabel}</p> : null}
          </div>
          <button
            aria-label={t("common.cancel")}
            className="siteDeleteConfirmClose"
            type="button"
            onClick={onCancel}
          >
            <X size={16} />
          </button>
        </header>
        <div className="siteDeleteConfirmBody">
          <p className="siteDeleteConfirmMessage">{message}</p>
        </div>
        <footer className="siteDeleteConfirmFooter">
          <div className="siteDeleteConfirmFooterActions">
            <button className="button ghost" type="button" onClick={onCancel}>
              {t("common.cancel")}
            </button>
          </div>
          <button
            className={action === "delete" ? "button danger" : "button primary"}
            type="button"
            onClick={onConfirm}
          >
            {action === "delete" ? <Trash2 size={16} /> : action === "edit" ? <Check size={16} /> : null}
            {confirmLabel}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}

function SiteDeleteConfirmPopup({
  open,
  siteName,
  isDeleting,
  onCancel,
  onConfirm
}: {
  open: boolean;
  siteName: string;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useUi();
  const isClient = useIsClient();
  useBodyScrollLock(open);

  if (!open || !isClient) {
    return null;
  }

  return createPortal(
    <div aria-labelledby="site-delete-title" aria-modal="true" className="siteDeleteConfirmOverlay" role="dialog">
      <button
        aria-label={t("common.cancel")}
        className="siteDeleteConfirmBackdrop"
        disabled={isDeleting}
        type="button"
        onClick={onCancel}
      />
      <div className="siteDeleteConfirmDialog">
        <header className="siteDeleteConfirmHeader">
          <div>
            <h3 id="site-delete-title">{t("sites.deleteModalTitle")}</h3>
            {siteName ? <p className="siteDeleteConfirmSubtitle">{siteName}</p> : null}
          </div>
          <button
            aria-label={t("common.cancel")}
            className="siteDeleteConfirmClose"
            disabled={isDeleting}
            type="button"
            onClick={onCancel}
          >
            <X size={16} />
          </button>
        </header>
        <div className="siteDeleteConfirmBody">
          <p className="siteDeleteConfirmMessage">{t("sites.deleteConfirmMessage").replace("{site}", siteName)}</p>
        </div>
        <footer className="siteDeleteConfirmFooter">
          <div className="siteDeleteConfirmFooterActions">
            <button className="button ghost" type="button" onClick={onCancel} disabled={isDeleting}>
              {t("common.cancel")}
            </button>
          </div>
          <LoadingButton
            className="button danger"
            icon={<Trash2 size={16} />}
            loading={isDeleting}
            loadingLabel={t("sites.deletingSite")}
            type="button"
            onClick={onConfirm}
          >
            {t("sites.deleteSite")}
          </LoadingButton>
        </footer>
      </div>
    </div>,
    document.body
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="emptyState">{message}</p>;
}

function CustomerTab({
  contacts,
  contractCount,
  province,
  provinceOptions,
  region,
  selectedOwner,
  siteName,
  systemUsers,
  onAddContact,
  onContactChange,
  onContractCountChange,
  onLocationChange,
  onOwnerChange,
  onProvinceChange,
  onRemoveContact,
  onSiteNameChange
}: {
  contacts: SiteContactEntry[];
  contractCount: number;
  province: string;
  provinceOptions: string[];
  region: string;
  selectedOwner: string;
  siteName: string;
  systemUsers: SystemUser[];
  onAddContact: () => void;
  onContactChange: (index: number, updates: Partial<SiteContactEntry>) => void;
  onContractCountChange: (count: number) => void;
  onLocationChange: (location: { latitude: string; longitude: string }) => void;
  onOwnerChange: (owner: string) => void;
  onProvinceChange: (value: string) => void;
  onRemoveContact: (index: number) => void;
  onSiteNameChange: (value: string) => void;
}) {
  const { t } = useUi();
  const ownerExists = systemUsers.some((user) => user.name === selectedOwner);
  const provinces = useMemo(
    () => mergeProvinceOptions(provinceOptions),
    [provinceOptions]
  );

  return (
    <div className="tabPane">
      <div className="formGrid">
        <Field label={`${t("fields.siteName")} *`} value={siteName} onChange={onSiteNameChange} />
        {contacts.map((contact, index) => (
          <div className="siteContactGroup" key={`contact-${index}`}>
            {contacts.length > 1 ? (
              <div className="siteContactGroupHeader">
                <strong>{t("sites.contactSetTitle").replace("{n}", String(index + 1))}</strong>
                <button
                  className="siteContactRemoveButton"
                  type="button"
                  onClick={() => onRemoveContact(index)}
                >
                  {t("sites.removeContactSet")}
                </button>
              </div>
            ) : null}
            <div className="formGrid">
              <Field
                label={`${t("fields.contactName")} *`}
                value={contact.name}
                onChange={(value) => onContactChange(index, { name: value })}
              />
              <Field
                label={`${t("fields.department")} *`}
                value={contact.department}
                onChange={(value) => onContactChange(index, { department: value })}
              />
              <Field
                label={`${t("fields.phone")} *`}
                value={contact.phone}
                onChange={(value) => onContactChange(index, { phone: value })}
              />
              <Field
                label={`${t("fields.email")} *`}
                value={contact.email}
                onChange={(value) => onContactChange(index, { email: value })}
              />
            </div>
          </div>
        ))}
        <div className="siteContactsActions">
          <button className="addLineButton" type="button" onClick={onAddContact}>
            <Plus size={14} />
            {t("sites.addContactSet")}
          </button>
        </div>
        <label className="label">
          {`${t("sites.contractCount")} *`}
          <input
            className="field"
            type="number"
            min={1}
            max={6}
            step={1}
            value={contractCount}
            onChange={(event) => {
              const nextCount = Number.parseInt(event.target.value, 10);

              if (!Number.isNaN(nextCount)) {
                onContractCountChange(nextCount);
              }
            }}
          />
        </label>
        <label className="label">
          {`${t("common.province")} *`}
          <SearchableSelect
            emptyMessage={t("sites.noProvinceFound")}
            options={provinces}
            placeholder={t("sites.searchProvince")}
            value={province}
            onChange={onProvinceChange}
          />
        </label>
        <label className="label">
          {`${t("fields.regionArea")} *`}
          <AppSelect
            className="select"
            disabled
            value={region}
          >
            {region ? (
              <option value={region}>{region}</option>
            ) : (
              <option value="">{t("sites.regionAwaitProvince")}</option>
            )}
          </AppSelect>
          <span className="fieldHint">{t("sites.regionLockedHint")}</span>
        </label>
        <label className="label">
          {`${t("fields.siteOwner")} *`}
          <AppSelect className="select" firstNameOnly value={ownerExists ? selectedOwner : ""} onChange={(event) => onOwnerChange(event.target.value)}>
            <option value="" disabled>{t("fields.siteOwner")}</option>
            {systemUsers.map((user) => (
              <option key={user.id} value={user.name}>
                {user.name}
              </option>
            ))}
          </AppSelect>
        </label>
        <SiteLocationFields onChange={onLocationChange} />
      </div>
    </div>
  );
}

function ContractTab({
  contract,
  contractCount,
  selectedContractIndex,
  onContractChange,
  onSelectedContractIndexChange,
  selectedInspectionTabs,
  onToggleInspectionTab
}: {
  contract: SiteContractItem;
  contractCount: number;
  selectedContractIndex: number;
  onContractChange: (updates: Partial<SiteContractItem>) => void;
  onSelectedContractIndexChange: (index: number) => void;
  selectedInspectionTabs: InspectionTab[];
  onToggleInspectionTab: (tabId: InspectionTab, checked: boolean) => void;
}) {
  const { lang, t } = useUi();
  const selectedVisitMonths = Array.isArray(contract.visitMonths) ? contract.visitMonths : [];
  const selectedPmCycle = contract.pmCycle ?? "ครึ่งปี";
  const visitLimit = getVisitCountForPmCycle(selectedPmCycle);
  const visitLimitLabel = lang === "th" ? `เลือกได้ ${selectedVisitMonths.length}/${visitLimit} เดือน` : `${selectedVisitMonths.length}/${visitLimit} months selected`;
  const availableVisitMonths = monthOptions.filter((month) => !selectedVisitMonths.includes(month.value));
  const orderedSelectedVisitMonths = monthOptions.filter((month) => selectedVisitMonths.includes(month.value));
  const canAddVisitMonth = visitLimit > selectedVisitMonths.length && availableVisitMonths.length > 0;
  const updateContractDetails = <K extends keyof SiteContractItem>(field: K, value: SiteContractItem[K]) => {
    onContractChange({ [field]: value } as Partial<SiteContractItem>);
  };
  const updatePmCycle = (value: string) => {
    const nextVisitCount = getVisitCountForPmCycle(value);

    onContractChange({
      pmCycle: value,
      visitCount: nextVisitCount ? String(nextVisitCount) : "",
      visitMonths: selectedVisitMonths.slice(0, nextVisitCount || undefined)
    });
  };
  const addVisitMonth = (month: string) => {
    if (!month || selectedVisitMonths.includes(month) || selectedVisitMonths.length >= visitLimit) {
      return;
    }

    updateContractDetails("visitMonths", [...selectedVisitMonths, month]);
  };
  const removeVisitMonth = (month: string) => {
    updateContractDetails("visitMonths", selectedVisitMonths.filter((item) => item !== month));
  };
  const contractStartDate = contract.contractStartDate ?? "";
  const contractEndDate = contract.contractEndDate ?? "";

  return (
    <div className="tabPane">
      <div className="formGrid">
        <label className="label">
          เลือกสัญญา
          <AppSelect className="select" value={String(selectedContractIndex)} onChange={(event) => onSelectedContractIndexChange(Number(event.target.value))}>
            {Array.from({ length: contractCount }, (_, index) => (
              <option key={index} value={String(index)}>{t("sites.contractAt").replace("{n}", String(index + 1))}</option>
            ))}
          </AppSelect>
        </label>
        <label className="label">
          {`${t("fields.pmCycle")} *`}
          <AppSelect
            className="select"
            value={selectedPmCycle}
            onChange={(event) => updatePmCycle(event.target.value)}
          >
            {["รายเดือน", "ราย3เดือน", "ราย4เดือน", "ครึ่งปี", "รายปี"].map((cycle) => (
              <option key={cycle} value={cycle}>{localizeLabel(cycle, lang)}</option>
            ))}
          </AppSelect>
        </label>
        <label className="label">
          {`${t("fields.contractNumber")} *`}
          <input className="field" value={contract.contractNumber ?? ""} placeholder={t("fields.contractNumber")} onChange={(event) => updateContractDetails("contractNumber", event.target.value)} />
        </label>
        <label className="label">
          {`${t("fields.projectName")} *`}
          <input className="field" value={contract.projectName ?? ""} placeholder={t("fields.projectName")} onChange={(event) => updateContractDetails("projectName", event.target.value)} />
        </label>
        {/* <label className="label">
          {t("fields.visitCount")}
          <input className="field" min={0} max={12} readOnly type="number" value={visitLimit || ""} placeholder={t("fields.visitCount")} />
        </label> */}
        <label className="label">
          {`${t("fields.contractStartDate")} *`}
          <FormDateInput
            aria-label={t("fields.contractStartDate")}
            value={contractStartDate}
            onChange={(nextValue) => updateContractDetails("contractStartDate", nextValue)}
          />
        </label>
        <label className="label">
          {`${t("fields.contractEndDate")} *`}
          <FormDateInput
            aria-label={t("fields.contractEndDate")}
            value={contractEndDate}
            onChange={(nextValue) => updateContractDetails("contractEndDate", nextValue)}
          />
        </label>
      </div>

      <section className="sectionCard">
        <div className="sectionTitleRow">
          <h3>{`${t("sites.visitMonths")} *`}</h3>
          <span>{visitLimitLabel}</span>
        </div>
        <AppSelect className="select" value="" disabled={!canAddVisitMonth} onChange={(event) => addVisitMonth(event.target.value)}>
          <option value="">{t("sites.selectVisitMonth")}</option>
          {availableVisitMonths.map((month) => (
            <option key={month.value} value={month.value}>{lang === "th" ? month.th : month.en}</option>
          ))}
        </AppSelect>
        {orderedSelectedVisitMonths.length > 0 ? (
          <div className="visitMonthChips">
            {orderedSelectedVisitMonths.map((month) => (
              <span key={month.value}>
                {lang === "th" ? month.th : month.en}
                <button type="button" aria-label={`${t("sites.removeVisitMonth")} ${lang === "th" ? month.th : month.en}`} onClick={() => removeVisitMonth(month.value)}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </section>

      <label className="uploadBox">
        <span>{t("sites.attachContract")}</span>
        <strong>
          <Upload size={16} />
          {t("sites.uploadPdf")}
        </strong>
        <input type="file" accept="application/pdf" />
      </label>

      <label className="label">
        {t("fields.contractNote")}
        <textarea className="textarea" value={contract.contractNote ?? ""} onChange={(event) => updateContractDetails("contractNote", event.target.value)} />
      </label>

      <label className="label">
        {`${t("fields.operatingSystem")} *`}
        <AppSelect
          className="select"
          value={contract.operatingSystem ?? ""}
          onChange={(event) => updateContractDetails("operatingSystem", event.target.value)}
        >
          <option value="">{t("fields.selectOperatingSystem")}</option>
          {OPERATING_SYSTEM_OPTIONS.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </AppSelect>
      </label>

      <section className="sectionCard">
        <h3>{t("sites.inspectionCategories")}</h3>
        <div className="checkCategoryGrid">
          {inspectionTabs.map((item) => (
            <CheckItem
              key={item.id}
              label={item.labelKey ? t(item.labelKey) : item.label}
              checked={selectedInspectionTabs.includes(item.id)}
              onChange={(checked) => onToggleInspectionTab(item.id, checked)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function SynapseTab({
  customItemsBySection,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  setCount,
  selectedItems,
  onToggleItem,
  onAddCustomItem,
  onRemoveCustomItem,
  onUpdateCustomItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onAddSet
}: {
  customItemsBySection: Record<string, string[]>;
  itemLabelsBySection: Record<string, Record<string, string>>;
  removedDefaultItemsBySection: Record<string, string[]>;
  setCount: number;
  selectedItems: string[];
  onToggleItem: (item: string, checked: boolean) => void;
  onAddCustomItem: (sectionId: string, item: string) => void;
  onRemoveCustomItem: (sectionId: string, item: string) => void;
  onUpdateCustomItem: (sectionId: string, item: string, nextItem: string) => void;
  onUpdateDefaultItem: (sectionId: string, item: string, nextItem: string) => void;
  onRemoveDefaultItem: (sectionId: string, item: string) => void;
  onAddSet: () => void;
}) {
  const { t } = useUi();

  return (
    <div className="tabPane">
      {Array.from({ length: setCount }, (_, index) => index + 1).map((setId) => (
        <SynapseSetPanel key={setId} customItemsBySection={customItemsBySection} itemLabelsBySection={itemLabelsBySection} removedDefaultItemsBySection={removedDefaultItemsBySection} setId={setId} selectedItems={selectedItems} onAddCustomItem={onAddCustomItem} onRemoveCustomItem={onRemoveCustomItem} onUpdateCustomItem={onUpdateCustomItem} onUpdateDefaultItem={onUpdateDefaultItem} onRemoveDefaultItem={onRemoveDefaultItem} onToggleItem={onToggleItem} />
      ))}
      <button className="addLineButton" type="button" onClick={onAddSet}>
        <Plus size={15} />
        {t("sites.addSynapseSet")}
      </button>
    </div>
  );
}

function SynapseSetPanel({
  customItemsBySection,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  setId,
  selectedItems,
  onAddCustomItem,
  onRemoveCustomItem,
  onUpdateCustomItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onToggleItem
}: {
  customItemsBySection: Record<string, string[]>;
  itemLabelsBySection: Record<string, Record<string, string>>;
  removedDefaultItemsBySection: Record<string, string[]>;
  setId: number;
  selectedItems: string[];
  onAddCustomItem: (sectionId: string, item: string) => void;
  onRemoveCustomItem: (sectionId: string, item: string) => void;
  onUpdateCustomItem: (sectionId: string, item: string, nextItem: string) => void;
  onUpdateDefaultItem: (sectionId: string, item: string, nextItem: string) => void;
  onRemoveDefaultItem: (sectionId: string, item: string) => void;
  onToggleItem: (item: string, checked: boolean) => void;
}) {
  return (
    <>
      <section className="sectionCard">
        <h3>CUSTOMER INFORMATION #{setId}</h3>
        <div className="formGrid">
          <Field label="Customer Name" placeholder="Customer Name" />
          <Field label="Synapse Version" placeholder="Synapse Version" />
          <Field label="Host Name" placeholder="Host Name" />
          <Field label="License Studies" placeholder="License Studies" />
          <Field label="Current Studies Per Year" placeholder="Current Studies Per Year" />
          <Field label="Antivirus Definition Date" type="date" />
        </div>
      </section>

      <section className="sectionCard">
        <h3>FREE SPACE (GB)</h3>
        <div className="quadGrid">
          {["Database O: Free (GB)", "Database O: Total (GB)", "Warm DB Free (GB)", "Warm DB Total (GB)"].map((item) => (
            <Field key={item} label={item} placeholder={item} />
          ))}
        </div>
      </section>

      <ChecklistSection customItems={customItemsBySection.synapseSystem ?? []} itemLabels={itemLabelsBySection.synapseSystem ?? {}} removedDefaultItems={removedDefaultItemsBySection.synapseSystem ?? []} title={`SYNAPSE SYSTEM CHECKLIST #${setId}`} items={synapseSystem} selectedItems={selectedItems} onAddItem={(item) => onAddCustomItem("synapseSystem", item)} onRemoveItem={(item) => onRemoveCustomItem("synapseSystem", item)} onUpdateItem={(item, nextItem) => onUpdateCustomItem("synapseSystem", item, nextItem)} onUpdateDefaultItem={(item, nextItem) => onUpdateDefaultItem("synapseSystem", item, nextItem)} onRemoveDefaultItem={(item) => onRemoveDefaultItem("synapseSystem", item)} onToggleItem={onToggleItem} />
      <Field label="Configuration Backup Path" placeholder="Configuration Backup Path" />

      <section className="sectionCard">
        <h3>BACKUP DEVICE / DATA BACKUP CHECKING #{setId}</h3>
        <RadioGroup label={`Backup Type ${setId}`} items={["DR Site", "NAS", "Other"]} />
        <Field label="Location" placeholder="Location" />
        <RadioGroup label={`Hardware Status ${setId}`} items={["ปกติ", "ผิดปกติ"]} />
        <RadioGroup label={`Backup Status ${setId}`} items={["ปกติ", "ผิดปกติ"]} />
        <Field label="Running Date" type="date" />
      </section>
    </>
  );
}

function DeviceTab({
  title,
  sectionId,
  fields,
  checklistTitle,
  checklist,
  addLabel,
  customItemsBySection,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  setCount,
  selectedItems,
  onToggleItem,
  onAddCustomItem,
  onRemoveCustomItem,
  onUpdateCustomItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onAddSet
}: {
  title: string;
  sectionId: string;
  fields: string[];
  checklistTitle: string;
  checklist: string[];
  addLabel: string;
  customItemsBySection: Record<string, string[]>;
  itemLabelsBySection: Record<string, Record<string, string>>;
  removedDefaultItemsBySection: Record<string, string[]>;
  setCount: number;
  selectedItems: string[];
  onToggleItem: (item: string, checked: boolean) => void;
  onAddCustomItem: (sectionId: string, item: string) => void;
  onRemoveCustomItem: (sectionId: string, item: string) => void;
  onUpdateCustomItem: (sectionId: string, item: string, nextItem: string) => void;
  onUpdateDefaultItem: (sectionId: string, item: string, nextItem: string) => void;
  onRemoveDefaultItem: (sectionId: string, item: string) => void;
  onAddSet: () => void;
}) {
  return (
    <div className="tabPane">
      {Array.from({ length: setCount }, (_, index) => index + 1).map((setId) => (
        <section className="sectionCard" key={setId}>
          <h3>{title} #{setId}</h3>
          <div className="formGrid">
            {fields.map((field) => (
              <Field key={field} label={field} placeholder={field} />
            ))}
          </div>
          <ChecklistSection customItems={customItemsBySection[sectionId] ?? []} itemLabels={itemLabelsBySection[sectionId] ?? {}} removedDefaultItems={removedDefaultItemsBySection[sectionId] ?? []} title={`${checklistTitle} #${setId}`} items={checklist} selectedItems={selectedItems} onAddItem={(item) => onAddCustomItem(sectionId, item)} onRemoveItem={(item) => onRemoveCustomItem(sectionId, item)} onUpdateItem={(item, nextItem) => onUpdateCustomItem(sectionId, item, nextItem)} onUpdateDefaultItem={(item, nextItem) => onUpdateDefaultItem(sectionId, item, nextItem)} onRemoveDefaultItem={(item) => onRemoveDefaultItem(sectionId, item)} onToggleItem={onToggleItem} />
        </section>
      ))}
      <button className="addLineButton" type="button" onClick={onAddSet}>
        <Plus size={15} />
        {addLabel}
      </button>
    </div>
  );
}

function EnvironmentTab({
  customItemsBySection,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  setCount,
  selectedItems,
  onToggleItem,
  onAddCustomItem,
  onRemoveCustomItem,
  onUpdateCustomItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onAddSet
}: {
  customItemsBySection: Record<string, string[]>;
  itemLabelsBySection: Record<string, Record<string, string>>;
  removedDefaultItemsBySection: Record<string, string[]>;
  setCount: number;
  selectedItems: string[];
  onToggleItem: (item: string, checked: boolean) => void;
  onAddCustomItem: (sectionId: string, item: string) => void;
  onRemoveCustomItem: (sectionId: string, item: string) => void;
  onUpdateCustomItem: (sectionId: string, item: string, nextItem: string) => void;
  onUpdateDefaultItem: (sectionId: string, item: string, nextItem: string) => void;
  onRemoveDefaultItem: (sectionId: string, item: string) => void;
  onAddSet: () => void;
}) {
  const { t } = useUi();

  return (
    <div className="tabPane">
      {Array.from({ length: setCount }, (_, index) => index + 1).map((setId) => (
        <EnvironmentSetPanel key={setId} customItemsBySection={customItemsBySection} itemLabelsBySection={itemLabelsBySection} removedDefaultItemsBySection={removedDefaultItemsBySection} setId={setId} selectedItems={selectedItems} onAddCustomItem={onAddCustomItem} onRemoveCustomItem={onRemoveCustomItem} onUpdateCustomItem={onUpdateCustomItem} onUpdateDefaultItem={onUpdateDefaultItem} onRemoveDefaultItem={onRemoveDefaultItem} onToggleItem={onToggleItem} />
      ))}
      <button className="addLineButton" type="button" onClick={onAddSet}>
        <Plus size={15} />
        {t("sites.addEnvironmentSet")}
      </button>
    </div>
  );
}

function EnvironmentSetPanel({
  customItemsBySection,
  itemLabelsBySection,
  removedDefaultItemsBySection,
  setId,
  selectedItems,
  onAddCustomItem,
  onRemoveCustomItem,
  onUpdateCustomItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onToggleItem
}: {
  customItemsBySection: Record<string, string[]>;
  itemLabelsBySection: Record<string, Record<string, string>>;
  removedDefaultItemsBySection: Record<string, string[]>;
  setId: number;
  selectedItems: string[];
  onAddCustomItem: (sectionId: string, item: string) => void;
  onRemoveCustomItem: (sectionId: string, item: string) => void;
  onUpdateCustomItem: (sectionId: string, item: string, nextItem: string) => void;
  onUpdateDefaultItem: (sectionId: string, item: string, nextItem: string) => void;
  onRemoveDefaultItem: (sectionId: string, item: string) => void;
  onToggleItem: (item: string, checked: boolean) => void;
}) {
  const { t } = useUi();

  return (
    <>
      <section className="sectionCard">
        <h3>CUSTOMER INFORMATION #{setId}</h3>
        <div className="formGrid">
          <Field label="Customer Name" placeholder="Customer Name" />
          <Field label="Location" placeholder="Location" />
        </div>
      </section>
      <ChecklistSection customItems={customItemsBySection.environmentMain ?? []} itemLabels={itemLabelsBySection.environmentMain ?? {}} removedDefaultItems={removedDefaultItemsBySection.environmentMain ?? []} title={`${t("sites.environmentChecklist")} #${setId}`} items={environmentMain} selectedItems={selectedItems} onAddItem={(item) => onAddCustomItem("environmentMain", item)} onRemoveItem={(item) => onRemoveCustomItem("environmentMain", item)} onUpdateItem={(item, nextItem) => onUpdateCustomItem("environmentMain", item, nextItem)} onUpdateDefaultItem={(item, nextItem) => onUpdateDefaultItem("environmentMain", item, nextItem)} onRemoveDefaultItem={(item) => onRemoveDefaultItem("environmentMain", item)} onToggleItem={onToggleItem} />
      <ChecklistSection customItems={customItemsBySection.environmentPower ?? []} itemLabels={itemLabelsBySection.environmentPower ?? {}} removedDefaultItems={removedDefaultItemsBySection.environmentPower ?? []} title={`${t("sites.cablingPowerChecklist")} #${setId}`} items={environmentPower} selectedItems={selectedItems} onAddItem={(item) => onAddCustomItem("environmentPower", item)} onRemoveItem={(item) => onRemoveCustomItem("environmentPower", item)} onUpdateItem={(item, nextItem) => onUpdateCustomItem("environmentPower", item, nextItem)} onUpdateDefaultItem={(item, nextItem) => onUpdateDefaultItem("environmentPower", item, nextItem)} onRemoveDefaultItem={(item) => onRemoveDefaultItem("environmentPower", item)} onToggleItem={onToggleItem} />
      <ChecklistSection customItems={customItemsBySection.environmentSecurity ?? []} itemLabels={itemLabelsBySection.environmentSecurity ?? {}} removedDefaultItems={removedDefaultItemsBySection.environmentSecurity ?? []} title={`SECURITY CHECKLIST #${setId}`} items={environmentSecurity} selectedItems={selectedItems} onAddItem={(item) => onAddCustomItem("environmentSecurity", item)} onRemoveItem={(item) => onRemoveCustomItem("environmentSecurity", item)} onUpdateItem={(item, nextItem) => onUpdateCustomItem("environmentSecurity", item, nextItem)} onUpdateDefaultItem={(item, nextItem) => onUpdateDefaultItem("environmentSecurity", item, nextItem)} onRemoveDefaultItem={(item) => onRemoveDefaultItem("environmentSecurity", item)} onToggleItem={onToggleItem} />
    </>
  );
}

function DiagTab({
  monitorCounts,
  setCount,
  onAddSet,
  onMonitorCountChange
}: {
  monitorCounts: Record<number, 1 | 2>;
  setCount: number;
  onAddSet: () => void;
  onMonitorCountChange: (setId: number, count: 1 | 2) => void;
}) {
  const { t } = useUi();
  const [diagRowsBySet, setDiagRowsBySet] = useState<Record<number, DiagSet["rows"]>>({});
  const diagSets = useMemo(() => (
    Array.from({ length: setCount }, (_, index) => {
      const id = index + 1;
      return {
        id,
        rows: diagRowsBySet[id] ?? createDiagSet(id).rows
      };
    })
  ), [diagRowsBySet, setCount]);

  const toggleDiagCheck = (setId: number, device: string, check: DiagCheck) => {
    setDiagRowsBySet((current) => {
      const rows = current[setId] ?? createDiagSet(setId).rows;
      const deviceValues = rows[device] ?? defaultDiagValues;

      return {
        ...current,
        [setId]: {
          ...rows,
          [device]: {
            ...deviceValues,
            [check]: !deviceValues[check]
          }
        }
      };
    });
  };

  return (
    <div className="tabPane">
      {diagSets.map((diagSet) => (
        <DiagSetPanel
          key={diagSet.id}
          diagSet={diagSet}
          monitorCount={monitorCounts[diagSet.id] ?? 2}
          onToggle={toggleDiagCheck}
          onMonitorCountChange={onMonitorCountChange}
        />
      ))}

      <button className="addLineButton" type="button" onClick={onAddSet}>
        <Plus size={15} />
        {t("sites.addDiagSet")}
      </button>
    </div>
  );
}

function DiagSetPanel({
  diagSet,
  monitorCount,
  onMonitorCountChange,
  onToggle
}: {
  diagSet: DiagSet;
  monitorCount: 1 | 2;
  onMonitorCountChange: (setId: number, count: 1 | 2) => void;
  onToggle: (setId: number, device: string, check: DiagCheck) => void;
}) {
  const { t } = useUi();
  const physicalStatusFields = [
    "Act. Times Monitor 1",
    ...(monitorCount === 2 ? ["Act. Times Monitor 2"] : []),
    "Backlight Times Monitor 1",
    ...(monitorCount === 2 ? ["Backlight Times Monitor 2"] : []),
    "Mfg Date Monitor 1",
    ...(monitorCount === 2 ? ["Mfg Date Monitor 2"] : [])
  ];

  return (
    <>
      <section className="sectionCard">
        <h3>{t("sites.diagSetTitle")} #{diagSet.id}</h3>
        <div className="formGrid">
          {["Customer Name", "Location", "Brand", "Model", "S/N", "IP Address", "OS"].map((field) => (
            <Field key={field} label={field} placeholder={field} />
          ))}
          <label className="label">
            {t("sites.monitorCount")}
            <AppSelect className="select" value={String(monitorCount)} onChange={(event) => onMonitorCountChange(diagSet.id, Number(event.target.value) === 1 ? 1 : 2)}>
              <option value={1}>1 Monitor</option>
              <option value={2}>2 Monitor</option>
            </AppSelect>
          </label>
        </div>
        <RadioGroup label={`Antivirus ${diagSet.id}`} items={["Installed", "No Installation"]} />
        <Field label="Definition Date" placeholder="DD/MM/YYYY" />
      </section>

      <Calibrate title={`Calibrate: Monitor 1 - DIAG #${diagSet.id}`} />
      {monitorCount === 2 ? <Calibrate title={`Calibrate: Monitor 2 - DIAG #${diagSet.id}`} /> : null}

      <section className="sectionCard">
        <RadioGroup label={`Diagnostic Monitor / SMPTE Pattern ${diagSet.id}`} items={["ปกติ", "ผิดปกติ"]} />
        <h3>{monitorCount === 1 ? "Physical Status 1" : "Physical Status"}</h3>
        <div className="formGrid">
          {physicalStatusFields.map((field) => (
            <Field key={field} label={field} placeholder={field.includes("Date") ? "DD/MM/YYYY" : field} />
          ))}
        </div>
      </section>

      <section className="sectionCard">
        <h3>{t("sites.deviceInspectionList")}</h3>
        <div className="deviceTable">
          <span className="tableHeader">{t("pm.device")}</span>
          <span className="tableHeader">Cleaning</span>
          <span className="tableHeader">Availability</span>
          <span className="tableHeader">Abnormal</span>
          <span className="tableHeader">Repaired</span>
          {diagDevices.map((device) => (
            <DiagRow
              key={device}
              device={device}
              values={diagSet.rows[device]}
              onToggle={(check) => onToggle(diagSet.id, device, check)}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function Calibrate({ title }: { title: string }) {
  return (
    <section className="sectionCard">
      <h3>{title}</h3>
      <div className="tripleGrid">
        {["Brand / Model", "S/N", "Target Min (cd/m²)", "Target Max (cd/m²)", "Result Min (cd/m²)", "Result Max (cd/m²)"].map((field) => (
          <Field key={field} label={field} placeholder={field} />
        ))}
      </div>
      <RadioGroup label="Calibrate Status" items={["ปกติ", "ผิดปกติ"]} />
    </section>
  );
}

function DiagRow({
  device,
  values,
  onToggle
}: {
  device: string;
  values: Record<DiagCheck, boolean>;
  onToggle: (check: DiagCheck) => void;
}) {
  return (
    <>
      <strong className="deviceName">{device}</strong>
      {diagChecks.map((check) => (
        <CheckDot
          key={check}
          checked={values[check]}
          label={`${device} ${check}`}
          onToggle={() => onToggle(check)}
        />
      ))}
    </>
  );
}

function Field({
  label,
  value = "",
  placeholder,
  type = "text",
  onChange
}: {
  label: string;
  value?: string;
  placeholder?: string;
  type?: "text" | "date";
  onChange?: (value: string) => void;
}) {
  const { lang } = useUi();
  const localizedLabel = localizeLabel(label, lang);
  const localizedPlaceholder = localizeLabel(placeholder ?? label, lang);
  const [dateValue, setDateValue] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);

  if (value !== syncedValue) {
    setSyncedValue(value);
    setDateValue(value);
  }

  if (type === "date") {
    return (
      <label className="label">
        {localizedLabel}
        <FormDateInput
          aria-label={localizedLabel}
          value={dateValue}
          onChange={setDateValue}
        />
      </label>
    );
  }

  return (
    <label className="label">
      {localizedLabel}
      <input
        className="field"
        type={type}
        value={onChange ? value : undefined}
        defaultValue={onChange ? undefined : value}
        placeholder={localizedPlaceholder}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      />
    </label>
  );
}

function ChecklistSection({
  customItems = [],
  itemLabels = {},
  removedDefaultItems = [],
  title,
  items,
  selectedItems,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
  onUpdateDefaultItem,
  onRemoveDefaultItem,
  onToggleItem
}: {
  customItems?: string[];
  itemLabels?: Record<string, string>;
  removedDefaultItems?: string[];
  title: string;
  items: string[];
  selectedItems?: string[];
  onAddItem?: (item: string) => void;
  onRemoveItem?: (item: string) => void;
  onUpdateItem?: (item: string, nextItem: string) => void;
  onUpdateDefaultItem?: (item: string, nextItem: string) => void;
  onRemoveDefaultItem?: (item: string) => void;
  onToggleItem?: (item: string, checked: boolean) => void;
}) {
  const { lang, t } = useUi();
  const [isAdding, setIsAdding] = useState(false);
  const [newItem, setNewItem] = useState("");
  const [editingItem, setEditingItem] = useState("");
  const [editingValue, setEditingValue] = useState("");
  const [confirmAction, setConfirmAction] = useState<"edit" | "delete" | null>(null);
  const visibleItems = items.filter((item) => !removedDefaultItems.includes(item));
  const allDisplayItems = [...visibleItems.map((item) => itemLabels[item] ?? item), ...customItems];
  const isDefaultEditingItem = items.includes(editingItem);
  const editingItemLabel = editingItem ? (itemLabels[editingItem] ?? editingItem) : "";
  const addItem = () => {
    const trimmedItem = newItem.trim();

    if (!trimmedItem) {
      return;
    }

    if (allDisplayItems.includes(trimmedItem)) {
      setNewItem("");
      setIsAdding(false);
      return;
    }

    onAddItem?.(trimmedItem);
    setNewItem("");
    setIsAdding(false);
  };
  const startEditing = (item: string) => {
    setEditingItem(item);
    setEditingValue(itemLabels[item] ?? item);
    setIsAdding(false);
  };
  const confirmEdit = () => {
    const trimmedItem = editingValue.trim();

    if (!editingItem || !trimmedItem || (trimmedItem !== (itemLabels[editingItem] ?? editingItem) && allDisplayItems.includes(trimmedItem))) {
      return;
    }

    if (isDefaultEditingItem) {
      onUpdateDefaultItem?.(editingItem, trimmedItem);
    } else {
      onUpdateItem?.(editingItem, trimmedItem);
    }

    setEditingItem("");
    setEditingValue("");
  };
  const deleteEditingItem = () => {
    if (!editingItem) {
      return;
    }

    if (isDefaultEditingItem) {
      onRemoveDefaultItem?.(editingItem);
    } else {
      onRemoveItem?.(editingItem);
    }

    setEditingItem("");
    setEditingValue("");
  };
  const canSaveEdit = () => {
    const trimmedItem = editingValue.trim();

    return Boolean(
      editingItem
      && trimmedItem
      && (trimmedItem === (itemLabels[editingItem] ?? editingItem) || !allDisplayItems.includes(trimmedItem))
    );
  };
  const requestEditConfirm = () => {
    if (!canSaveEdit()) {
      return;
    }

    setConfirmAction("edit");
  };
  const requestDeleteConfirm = () => {
    if (!editingItem) {
      return;
    }

    setConfirmAction("delete");
  };
  const handleConfirmAction = () => {
    if (confirmAction === "edit") {
      confirmEdit();
    } else if (confirmAction === "delete") {
      deleteEditingItem();
    }

    setConfirmAction(null);
  };

  return (
    <section className="sectionCard">
      <ChecklistItemConfirmPopup
        action={confirmAction}
        itemLabel={editingItemLabel}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
      />
      <div className="checklistHeader">
        <h3>{localizeLabel(title, lang)}</h3>
        {onAddItem ? (
          <button className="checklistAddButton" type="button" onClick={() => setIsAdding((current) => !current)} aria-label={t("sites.addChecklistItem")}>
            <Plus size={14} />
          </button>
        ) : null}
      </div>
      {isAdding ? (
        <div className="inlineChecklistForm">
          <input
            className="field"
            value={newItem}
            placeholder={t("sites.addChecklistItem")}
            onChange={(event) => setNewItem(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addItem();
              }
            }}
          />
          <button className="button subtle" type="button" onClick={addItem}>{t("common.add")}</button>
        </div>
      ) : null}
      <div className="checkList">
        {visibleItems.map((item) => (
          <div className="checkItemWithAction" key={item}>
            {editingItem === item ? (
              <div className="checkItemEditRow">
                <input
                  className="field"
                  value={editingValue}
                  onChange={(event) => setEditingValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      requestEditConfirm();
                    }
                  }}
                />
                <button className="iconButton confirmChecklistButton" type="button" onClick={requestEditConfirm} aria-label={`${t("sites.confirmChecklistItem")} ${itemLabels[item] ?? item}`}>
                  <Check size={14} />
                </button>
                <button className="iconButton deleteChecklistButton" type="button" onClick={requestDeleteConfirm} aria-label={`${t("sites.deleteChecklistItem")} ${itemLabels[item] ?? item}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <>
                <CheckItem
                  label={itemLabels[item] ?? item}
                  checked={selectedItems?.includes(item)}
                  onChange={onToggleItem ? (checked) => onToggleItem(item, checked) : undefined}
                />
                {onUpdateDefaultItem ? (
                  <button className="iconButton" type="button" onClick={() => startEditing(item)} aria-label={`${t("sites.editChecklistItem")} ${itemLabels[item] ?? item}`}>
                    <Pencil size={14} />
                  </button>
                ) : null}
              </>
            )}
          </div>
        ))}
        {customItems.map((item) => (
          <div className="checkItemWithAction" key={item}>
            {editingItem === item ? (
              <div className="checkItemEditRow">
                <input
                  className="field"
                  value={editingValue}
                  onChange={(event) => setEditingValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      requestEditConfirm();
                    }
                  }}
                />
                <button className="iconButton confirmChecklistButton" type="button" onClick={requestEditConfirm} aria-label={`${t("sites.confirmChecklistItem")} ${item}`}>
                  <Check size={14} />
                </button>
                <button className="iconButton deleteChecklistButton" type="button" onClick={requestDeleteConfirm} aria-label={`${t("sites.deleteChecklistItem")} ${item}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <>
                <CheckItem
                  label={item}
                  checked={selectedItems?.includes(item)}
                  onChange={onToggleItem ? (checked) => onToggleItem(item, checked) : undefined}
                />
                {onUpdateItem ? (
                  <button className="iconButton" type="button" onClick={() => startEditing(item)} aria-label={`${t("sites.editChecklistItem")} ${item}`}>
                    <Pencil size={14} />
                  </button>
                ) : null}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function CheckItem({
  label,
  checked,
  onChange
}: {
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const { lang } = useUi();

  return (
    <label className="checkItem">
      <input
        type="checkbox"
        checked={checked}
        defaultChecked={checked === undefined ? true : undefined}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span>
        <Check size={12} />
      </span>
      <strong>{localizeLabel(label, lang)}</strong>
    </label>
  );
}

function CheckDot({
  checked = false,
  label,
  onToggle
}: {
  checked?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <span className="dotCell">
      <button
        className={checked ? "checkedDot" : "emptyDot"}
        type="button"
        aria-label={label}
        aria-pressed={checked}
        onClick={onToggle}
      >
        {checked ? <Check size={11} /> : null}
      </button>
    </span>
  );
}

function RadioGroup({ label, items }: { label: string; items: string[] }) {
  const { lang } = useUi();

  return (
    <div className="radioGroup">
      <strong>{localizeLabel(label, lang)}</strong>
      <div>
        {items.map((item, index) => (
          <label key={item}>
            <input name={`${label}-${item}`} type="radio" defaultChecked={index === 0} />
            <span />
            {localizeLabel(item, lang)}
          </label>
        ))}
      </div>
    </div>
  );
}
