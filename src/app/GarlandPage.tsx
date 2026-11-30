import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import {
  Badge,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Input,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Spinner,
  useRestoreFocusSource,
  useRestoreFocusTarget,
} from "@fluentui/react-components";
import {
  DeleteRegular,
  InfoRegular,
  MoreHorizontalRegular,
  QuestionCircleRegular,
} from "@fluentui/react-icons";
import {
  availableChristmasDesigns,
  christmasDesigns,
} from "../domain/content/designs";
import {
  countConfigured,
  isGarlandComplete,
  MAX_LAYERED_BANDERINES,
} from "../domain/garland/layered";
import {
  loadDesignImports,
  printedTextIssue,
  type DesignImports,
} from "../services/banderinPreview";
import { buildLayeredWhatsAppMessage } from "../services/garlandMessage";
import { getWhatsAppUrl } from "../services/whatsapp";
import { restoreDraftPhotos } from "../services/draftPhotos";
import { OrderPreparationError, prepareOrderSubmission } from "../services/prepareOrderSubmission";
import { OrderSubmissionError, submitOrder } from "../services/submitOrder";
import { editorRenderContext } from "../services/banderinPreview";
import { toPalettes } from "../domain/render/fills";
import { useLayeredGarlandStore } from "../store/layeredGarlandStore";
import GarlandCarousel from "../components/garland/GarlandCarousel";
import GarlandOverview from "../components/garland/GarlandOverview";
import LayerEditor from "../components/editor/LayerEditor";
import HelpDialog from "../components/help/HelpDialog";
import CollectionLoading from "../components/CollectionLoading";
import {
  useOnboarding,
  useOnboardingTarget,
} from "../components/onboarding/OnboardingProvider";
import { useOnboardingStore } from "../store/onboardingStore";
import Logo from "../public/assets/images/logo petu.svg";
import { christmasText as text, commonText } from "../config/collectionText";

export default function App() {
  const { p } = useSearch({ from: "/$collectionSlug" });
  const navigate = useNavigate();
  const slots = useLayeredGarlandStore((state) => state.slots);
  const orderNumber = useLayeredGarlandStore((state) => state.orderNumber);
  const addItem = useLayeredGarlandStore((state) => state.addItem);
  const setDesign = useLayeredGarlandStore((state) => state.setDesign);
  const setOverrides = useLayeredGarlandStore((state) => state.setOverrides);
  const duplicateItem = useLayeredGarlandStore((state) => state.duplicateItem);
  const removeItem = useLayeredGarlandStore((state) => state.removeItem);
  const setOrderNumber = useLayeredGarlandStore(
    (state) => state.setOrderNumber,
  );

  const onboarding = useOnboarding();
  const hasCompletedOnboarding = useOnboardingStore(
    (state) => state.hasCompleted,
  );
  const introTarget = useOnboardingTarget("intro");
  const addTarget = useOnboardingTarget("add");
  const finishTarget = useOnboardingTarget("finish");
  const actionsTarget = useOnboardingTarget("actions");
  const progressTarget = useOnboardingTarget("progress");
  const orderTarget = useOnboardingTarget("order");

  const [imports, setImports] = useState<DesignImports>();
  const [loadError, setLoadError] = useState("");
  const [animationReady, setAnimationReady] = useState(false);
  const [minimumLoadingElapsed, setMinimumLoadingElapsed] = useState(false);
  const [loadingFinished, setLoadingFinished] = useState(false);
  const [photosReady, setPhotosReady] = useState(false);
  const [photoRestoreError, setPhotoRestoreError] = useState("");
  const [photoRestoreAttempt, setPhotoRestoreAttempt] = useState(0);
  const [missingPhotos, setMissingPhotos] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number>();
  const [deleteTarget, setDeleteTarget] = useState<{
    index: number;
    source: "editor" | "carousel";
  }>();
  const deleteFocusSource = useRestoreFocusSource();
  const editorOptionsFocusTarget = useRestoreFocusTarget();
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [sending, setSending] = useState(false);
  const [sendingMessage, setSendingMessage] = useState("");
  const [uploadAnimationError, setUploadAnimationError] = useState(false);
  const [savedOrder, setSavedOrder] = useState<{ url: string; whatsapp: string }>();
  const sendingRef = useRef(false);
  const captchaRef = useRef<HCaptcha>(null);
  const captchaSiteKey = import.meta.env.VITE_HCAPTCHA_SITE_KEY;
  const [helpOpen, setHelpOpen] = useState(false);
  const [scrollRequest, setScrollRequest] = useState<{
    index: number;
    id: number;
  } | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    index: number;
    id: number;
    target: "card" | "delete";
  } | null>(null);
  const [textCheck, setTextCheck] = useState<{
    slots?: typeof slots;
    imports?: DesignImports;
    issue: string;
  }>({ issue: "" });

  useEffect(() => {
    let cancelled = false;
    const original = useLayeredGarlandStore.getState().slots;
    void restoreDraftPhotos(original).then((result) => {
      if (cancelled) return;
      if (useLayeredGarlandStore.getState().slots !== original) {
        setPhotoRestoreAttempt((attempt) => attempt + 1);
        return;
      }
      useLayeredGarlandStore.setState({ slots: result.slots });
      setMissingPhotos(result.missing);
      setPhotoRestoreError("");
      setPhotosReady(true);
    }).catch(() => {
      if (!cancelled) setPhotoRestoreError(text.draftPhotoError);
    });
    return () => { cancelled = true; };
  }, [photoRestoreAttempt]);

  useEffect(() => {
    let cancelled = false;
    loadDesignImports()
      .then((loaded) => {
        if (!cancelled) setImports(loaded);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(
          error instanceof Error
            ? error.message
            : text.designLoadError,
        );
      });
    return () => { cancelled = true; };
  }, [availableChristmasDesigns]);

  useEffect(() => {
    if (!animationReady) return;
    const timer = window.setTimeout(() => setMinimumLoadingElapsed(true), 2000);
    return () => window.clearTimeout(timer);
  }, [animationReady]);

  const loadingFading = !!imports && minimumLoadingElapsed && !loadError;
  useEffect(() => {
    if (!loadingFading) return;
    const timer = window.setTimeout(() => setLoadingFinished(true), 500);
    return () => window.clearTimeout(timer);
  }, [loadingFading]);

  useEffect(() => {
    let cancelled = false;
    if (!imports) return;
    void Promise.all(
      slots.map(async (slot, index) => {
        if (!slot || !imports[slot.designId]) return undefined;
        const issue = await printedTextIssue(
          imports[slot.designId],
          slot.overrides,
        );
        return issue ? text.textIssueAt(index + 1, issue) : undefined;
      }),
    )
      .then((issues) => {
        if (!cancelled)
          setTextCheck({ slots, imports, issue: issues.find(Boolean) ?? "" });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setTextCheck({
            slots,
            imports,
            issue:
              error instanceof Error
                ? error.message
                : text.textCheckError,
          });
      });
    return () => {
      cancelled = true;
    };
  }, [imports, slots]);

  useEffect(() => {
    if (p)
      void navigate({
        to: "/$collectionSlug",
        params: { collectionSlug: "navidad-2026" },
        search: { p },
        replace: true,
        resetScroll: false,
      });
  }, [p, navigate]);

  useEffect(() => {
    if (p && !orderNumber) setOrderNumber(p);
    // Solo al entrar con un enlace que ya trae número de pedido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = countConfigured(slots);
  const unavailable = slots.some(
    (slot) =>
      slot &&
      !availableChristmasDesigns.some((design) => design.id === slot.designId),
  );
  const complete = isGarlandComplete(slots) && !unavailable;
  const textCheckPending =
    !imports || textCheck.slots !== slots || textCheck.imports !== imports;
  const textIssue = textCheckPending ? "" : textCheck.issue;
  const remaining = MAX_LAYERED_BANDERINES - total;
  const editingItem =
    editingIndex === undefined ? undefined : (slots[editingIndex] ?? undefined);
  const editingDesign = christmasDesigns.find(
    ({ id }) => id === editingItem?.designId,
  );

  const openPosition = (index: number) => {
    if (!slots[index]) addItem(index);
    if (onboarding.step === "add") onboarding.setStep("design");
    setEditingIndex(index);
  };

  const closeEditor = () => {
    setEditingIndex(undefined);
    if (!hasCompletedOnboarding && total > 0 &&
      (onboarding.step === "design" || onboarding.step === "colors" ||
        onboarding.step === "text" || onboarding.step === "photo" || onboarding.step === "finish"))
      onboarding.setStep("actions");
  };

  const cancelDelete = () => {
    if (deleteTarget?.source === "carousel") {
      setFocusRequest((current) => ({
        index: deleteTarget.index,
        id: (current?.id ?? 0) + 1,
        target: "delete",
      }));
    }
    setDeleteTarget(undefined);
  };

  useEffect(() => {
    setSavedOrder(undefined);
  }, [slots, orderNumber]);

  const handleWhatsApp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sendingRef.current) return;
    if (!complete || textCheckPending || textIssue) {
      setOrderError(textIssue || text.checking);
      return;
    }
    if (!orderNumber.trim()) {
      setOrderError(commonText.orderRequired);
      return;
    }
    if (!captchaToken || !imports) {
      setOrderError(text.captchaPrompt);
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setOrderError("");
    setSendingMessage(text.preparingOrder);
    try {
      const templates = new Map(Object.entries(imports).map(([id, imported]) => [id, imported.template]));
      const submission = await prepareOrderSubmission(slots, templates, toPalettes(editorRenderContext));
      const id = await submitOrder(submission, orderNumber, captchaToken, undefined, (progress) => {
        if (progress.stage === "starting") setSendingMessage(text.startingOrder);
        else if (progress.stage === "uploading") setSendingMessage(text.uploadingPhoto(progress.current, progress.total));
        else setSendingMessage(text.confirmingOrder);
      });
      const url = new URL(`/navidad-2026/pedido/${id}`, window.location.origin).href;
      const message = `${buildLayeredWhatsAppMessage(orderNumber, slots)}\n\nPedido guardado: ${url}`;
      setSavedOrder({ url, whatsapp: getWhatsAppUrl(message) });
    } catch (error) {
      if (error instanceof OrderPreparationError || error instanceof OrderSubmissionError) {
        setOrderError(error.message);
      } else {
        console.error("No se pudo preparar o enviar el pedido:", error);
        setOrderError(text.orderSubmitError);
      }
    } finally {
      setCaptchaToken("");
      captchaRef.current?.resetCaptcha();
      sendingRef.current = false;
      setSending(false);
    }
  };

  if (photoRestoreError) {
    return <main className="app-shell"><p role="alert">{photoRestoreError}</p><Button onClick={() => {
      setPhotoRestoreError("");
      setPhotoRestoreAttempt((attempt) => attempt + 1);
    }}>{text.retry}</Button></main>;
  }

  if (!photosReady || (!loadError && !loadingFinished)) {
    return (
      <CollectionLoading
        onAnimationReady={() => setAnimationReady(true)}
        fading={loadingFading}
        onFadeEnd={() => setLoadingFinished(true)}
      />
    );
  }

  return (
    <main className="app-shell">
      {missingPhotos && <p role="alert">{text.draftPhotoMissing}</p>}
      <header className="topbar">
        <a className="wordmark" href="#inicio" aria-label={commonText.home}>
          <img src={Logo} alt="Petu" />
        </a>
        <Button
          appearance="subtle"
          icon={<QuestionCircleRegular />}
          aria-label={text.openHelp}
          title={text.help}
          onClick={() => setHelpOpen(true)}
        />
      </header>

      <section className="intro" id="inicio">
        <div>
          <h1>
            {text.titleStart}
            <br />
            <em>{text.titleAccent}</em>
          </h1>
        </div>
        <p className="intro-copy">
          {text.intro}
        </p>
      </section>

      <section
        className="garland-builder"
        aria-label={text.builderLabel}
      >
        <div className="preview-heading" ref={introTarget}>
          <div>
            <p className="eyebrow">{commonText.previewEyebrow}</p>
            <h2>{text.collectionTitle}</h2>
          </div>
          <Badge
            appearance={complete ? "filled" : "outline"}
            color={complete ? "success" : "informative"}
          >
            {total} / {MAX_LAYERED_BANDERINES}
          </Badge>
        </div>
        {loadError ? (
          <p className="form-error" role="alert">
            {loadError}
          </p>
        ) : imports ? (
          <>
            <GarlandOverview
              slots={slots}
              imports={imports}
              onSelectPosition={(index) =>
                setScrollRequest((current) => ({
                  index,
                  id: (current?.id ?? 0) + 1,
                }))
              }
            />
            <p className="carousel-swipe-hint" ref={actionsTarget}>
              {text.carouselHint}
            </p>
            <div ref={addTarget}>
              <GarlandCarousel
                scrollRequest={scrollRequest}
                slots={slots}
                imports={imports}
                onSelectPosition={openPosition}
                onDuplicatePosition={duplicateItem}
                onRemovePosition={(index) => setDeleteTarget({ index, source: "carousel" })}
                focusRequest={focusRequest}
              />
            </div>
          </>
        ) : null}
        <div className="garland-progress" ref={progressTarget}>
          <div
            className="progress-track"
            aria-label={commonText.progressLabel(total, MAX_LAYERED_BANDERINES)}
          >
            <span style={{ width: `${total * 10}%` }} />
          </div>
          <p className="progress-copy">
            {unavailable
              ? text.unavailableDesign
              : textIssue ||
                (complete
                  ? text.complete
                  : text.remaining(remaining))}
          </p>
        </div>
        <Button
          ref={orderTarget}
          appearance="primary"
          size="large"
          className="continue-button"
          onClick={() => setOrderDialogOpen(true)}
          disabled={!complete || textCheckPending || !!textIssue}
        >
          {commonText.continue} <span aria-hidden="true">↗</span>
        </Button>
      </section>

      <footer className="footer-note">
        {commonText.footer} <span>✳</span>
      </footer>

      {imports &&
        editingIndex !== undefined &&
        editingItem &&
        imports[editingItem.designId] && (
          <div
            className="garland-editor-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={text.editLabel(editingIndex + 1)}
          >
            <LayerEditor
              imports={imports}
              designId={editingItem.designId}
              overrides={editingItem.overrides}
              onDesignChange={(designId) => setDesign(editingIndex, designId)}
              onOverridesChange={(overrides) =>
                setOverrides(editingIndex, overrides)
              }
              header={
                <header className="sphere-editor-header">
                  <div>
                    <p className="eyebrow">
                      {text.itemHeading(editingIndex + 1)}
                    </p>
                    <h1>{editingDesign?.name}</h1>
                  </div>
                  <section>
                    <Button ref={finishTarget} appearance="primary" aria-label={text.finishLabel} onClick={closeEditor}>
                      {text.finish}
                    </Button>
                    <Menu>
                      <MenuTrigger disableButtonEnhancement>
                        <Button
                          {...editorOptionsFocusTarget}
                          appearance="subtle"
                          icon={<MoreHorizontalRegular />}
                          aria-label={text.options}
                          title={text.options}
                        />
                      </MenuTrigger>
                      <MenuPopover>
                        <MenuList>
                          <MenuItem
                            icon={<DeleteRegular />}
                            onClick={() => setDeleteTarget({ index: editingIndex, source: "editor" })}
                          >
                            {text.remove}
                          </MenuItem>
                        </MenuList>
                      </MenuPopover>
                    </Menu>
                  </section>
                </header>
              }
            />
          </div>
        )}
      {imports &&
        editingIndex !== undefined &&
        editingItem &&
        !imports[editingItem.designId] && (
          <div
            className="garland-editor-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={text.unavailableTitle}
          >
            <div className="sphere-editor-header">
              <Button appearance="primary" aria-label={text.finishLabel} onClick={closeEditor}>
                {text.finish}
              </Button>
              <div>
                <h1>{text.unavailableTitle}</h1>
                <p>
                  {text.unavailableDescription(editingDesign?.name ?? editingItem.designId)}
                </p>
                <Button
                  onClick={() =>
                    setDesign(editingIndex, availableChristmasDesigns[0].id)
                  }
                >
                  {text.replaceUnavailable}
                </Button>
              </div>
            </div>
          </div>
        )}

      <Dialog
        open={deleteTarget !== undefined}
        onOpenChange={(_, data) => {
          if (!data.open) cancelDelete();
        }}
      >
        <DialogSurface {...(deleteTarget?.source === "editor" ? deleteFocusSource : {})}>
          <DialogBody>
            <DialogTitle>{text.removeTitle}</DialogTitle>
            <DialogContent>{text.removeDescription}</DialogContent>
            <DialogActions>
              <Button autoFocus onClick={cancelDelete}>
                {commonText.cancel}
              </Button>
              {deleteTarget && (
                <Button
                  appearance="primary"
                  onClick={() => {
                    removeItem(deleteTarget.index);
                    if (deleteTarget.source === "editor") {
                      setEditingIndex(undefined);
                      if (onboarding.step === "design" || onboarding.step === "colors" ||
                        onboarding.step === "text" || onboarding.step === "photo" || onboarding.step === "finish") {
                        onboarding.setStep("add");
                      }
                    }
                    setFocusRequest((current) => ({
                      index: deleteTarget.index,
                      id: (current?.id ?? 0) + 1,
                      target: "card",
                    }));
                    setDeleteTarget(undefined);
                  }}
                >
                  {text.remove}
                </Button>
              )}
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      <Dialog
        open={orderDialogOpen}
        onOpenChange={(_, data) => {
          if (sendingRef.current) return;
          setOrderDialogOpen(data.open);
          setOrderError("");
        }}
      >
        <DialogSurface>
          <form onSubmit={handleWhatsApp}>
            <DialogBody>
              <DialogTitle>{commonText.orderNumber}</DialogTitle>
              <DialogContent>
                <div className="order-field">
                  <div className="order-label-row">
                    <label htmlFor="order-number">
                      {commonText.orderPrompt}
                    </label>
                    <Popover positioning={{ position: "above", align: "end" }}>
                      <PopoverTrigger disableButtonEnhancement>
                        <Button
                          appearance="subtle"
                          icon={<InfoRegular />}
                          aria-label={commonText.orderHelpLabel}
                        />
                      </PopoverTrigger>
                      <PopoverSurface className="order-info">
                        {commonText.orderHelp}
                      </PopoverSurface>
                    </Popover>
                  </div>
                  <Input
                    id="order-number"
                    autoFocus
                    value={orderNumber}
                    disabled={sending}
                    maxLength={100}
                    placeholder={commonText.orderNumber}
                    onChange={(_, data) => {
                      setOrderNumber(data.value);
                      setOrderError("");
                    }}
                  />
                </div>
                {orderError && (
                  <div className="order-error" role="alert">
                    <strong>{text.orderErrorTitle}</strong>
                    <p>{orderError}</p>
                    <p>{text.orderDraftSafe}</p>
                  </div>
                )}
                <section className="order-summary">
                  <h3>{text.orderSummary}</h3>
                  <pre>
                    {buildLayeredWhatsAppMessage(orderNumber || "—", slots)}
                  </pre>
                </section>
                {savedOrder ? (
                  <div role="status">
                    <p>{text.savedOrder}</p>
                    <a href={savedOrder.url} target="_blank" rel="noopener noreferrer">{text.orderLink}</a>
                  </div>
                ) : captchaSiteKey ? (
                  <div>
                    <p>{text.captchaPrompt}</p>
                    <HCaptcha
                      ref={captchaRef}
                      sitekey={captchaSiteKey}
                      languageOverride="es"
                      sentry={false}
                      onVerify={(token) => { setCaptchaToken(token); setOrderError(""); }}
                      onExpire={() => setCaptchaToken("")}
                      onError={() => { setCaptchaToken(""); setOrderError(text.captchaError); }}
                    />
                  </div>
                ) : <p className="form-error" role="alert">{text.captchaMissing}</p>}
              </DialogContent>
              {sending && (
                <div className="order-submission-progress" role="status" aria-live="polite">
                  {!uploadAnimationError && <img className="order-upload-animation" src="/assets/animations/upload.gif" alt="" onError={() => {
                    console.error("No se pudo cargar la animación de subida.");
                    setUploadAnimationError(true);
                  }} />}
                  <Spinner size="small" />
                  <div><strong>{sendingMessage}</strong><p>{text.savingOrder}</p></div>
                </div>
              )}
              <DialogActions>
                <Button
                  appearance="secondary"
                  disabled={sending}
                  onClick={() => setOrderDialogOpen(false)}
                >
                  {commonText.cancel}
                </Button>
                {savedOrder ? (
                  <Button as="a" appearance="primary" href={savedOrder.whatsapp} target="_blank" rel="noopener noreferrer">
                    {commonText.openWhatsApp}
                  </Button>
                ) : (
                  <Button
                    appearance="primary"
                    type="submit"
                    disabled={sending || !captchaToken || !complete || textCheckPending || !!textIssue}
                  >
                    {text.saveOrder}
                  </Button>
                )}
              </DialogActions>
            </DialogBody>
          </form>
        </DialogSurface>
      </Dialog>
      <HelpDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onReplayTutorial={() => {
          setHelpOpen(false);
          onboarding.restart();
        }}
      />
    </main>
  );
}
