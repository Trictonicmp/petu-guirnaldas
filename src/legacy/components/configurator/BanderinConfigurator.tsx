import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Input,
  ToggleButton,
} from "@fluentui/react-components";
import {
  ArrowLeftRegular,
  ArrowRightRegular,
  DeleteRegular,
  ImageRegular,
} from "@fluentui/react-icons";
import { colors } from "../../domain/colors/colors";
import { designs } from "../../domain/designs/designs";
import type { GarlandItem, GarlandShape } from "../../domain/garland/types";
import { getDesignPreview } from "../../services/assets";
import { commonText, dayOfTheDeadText as text } from "../../../config/collectionText";

function DesignPreview({
  designId,
  name,
  type,
}: {
  designId: string;
  name: string;
  type: (typeof designs)[number]["type"];
}) {
  const [unavailable, setUnavailable] = useState(false);
  const src = getDesignPreview(designId, type);

  if (type === "other") {
    return (
      <span className="design-preview-icon" aria-hidden="true">
        <ImageRegular />
      </span>
    );
  }

  if (!src || unavailable) {
    return (
      <span className="design-preview-fallback" aria-hidden="true">
        {name.slice(0, 3).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      className="design-preview-image"
      src={src}
      alt=""
      onError={() => setUnavailable(true)}
    />
  );
}

type BanderinConfiguratorProps = {
  open: boolean;
  position: number;
  editing: boolean;
  shape: GarlandShape;
  designId: string;
  colorId: string;
  customName: string;
  error: string;
  onShapeChange: (shape: GarlandShape) => void;
  onDesignChange: (designId: string) => void;
  onColorChange: (colorId: string) => void;
  onNameChange: (name: string) => void;
  onSave: (item: Omit<GarlandItem, "id">) => void;
  onDelete: () => void;
  onClose: () => void;
};

export default function BanderinConfigurator({
  open,
  position,
  editing,
  shape,
  designId,
  colorId,
  customName,
  error,
  onShapeChange,
  onDesignChange,
  onColorChange,
  onNameChange,
  onSave,
  onDelete,
  onClose,
}: BanderinConfiguratorProps) {
  const [step, setStep] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const availableDesigns = designs.filter((design) =>
    design.supportedShapes.includes(shape),
  );
  const selectedDesign = availableDesigns.find(
    (design) => design.id === designId,
  );

  useEffect(() => {
    if (open) {
      setStep(0);
      setDirection("forward");
    }
  }, [open, position]);

  const moveToStep = (nextStep: number) => {
    setDirection(nextStep > step ? "forward" : "backward");
    setStep(nextStep);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < 2) {
      moveToStep(step + 1);
      return;
    }
    onSave({
      shape,
      designId,
      colorId,
      ...(selectedDesign?.type === "name" || selectedDesign?.type === "other"
        ? { customization: { name: customName.trim() } }
        : {}),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(_, data) => {
        if (!data.open) onClose();
      }}
    >
      <DialogSurface className="configurator-surface">
        <form onSubmit={handleSubmit}>
          <DialogBody>
            <DialogTitle>
              {text.editor.title(editing, position)}
            </DialogTitle>
            <DialogContent>
              <div
                className="configurator-step-indicator"
                aria-label={text.editor.step(step + 1)}
              >
                {text.editor.steps.map((label, index) => (
                  <span
                    key={label}
                    className={
                      index === step
                        ? "is-current"
                        : index < step
                          ? "is-complete"
                          : ""
                    }
                  >
                    <i>{index + 1}</i>
                    {label}
                  </span>
                ))}
              </div>
              <div
                key={step}
                className={`configurator-step-panel slide-${direction}`}
              >
                {step === 0 && (
                  <section className="builder-section shape-section">
                    <div className="section-heading">
                      <span className="step-index">01</span>
                      <h2>{text.editor.chooseShape}</h2>
                    </div>
                    <div
                      className="shape-options"
                      role="group"
                      aria-label={text.editor.shape}
                    >
                      <ToggleButton
                        type="button"
                        className="shape-toggle"
                        checked={shape === "semi-circle"}
                        onClick={() => onShapeChange("semi-circle")}
                        aria-label={text.editor.semicircle}
                      >
                        <img src="/assets/semi-circulo-formabase.svg" alt="" />
                        <span>{text.editor.semicircle}</span>
                      </ToggleButton>
                      <ToggleButton
                        type="button"
                        className="shape-toggle"
                        checked={shape === "rectangle"}
                        onClick={() => onShapeChange("rectangle")}
                        aria-label={text.editor.rectangle}
                      >
                        <img src="/assets/tradicional-formabase.svg" alt="" />
                        <span>{text.editor.rectangle}</span>
                      </ToggleButton>
                    </div>
                  </section>
                )}

                {step === 1 && (
                  <section className="builder-section design-step">
                    <div className="section-heading">
                      <span className="step-index">02</span>
                      <h2>{text.editor.chooseDesign}</h2>
                    </div>
                    <div className="design-grid">
                      {availableDesigns.map((design) => (
                        <ToggleButton
                          key={design.id}
                          type="button"
                          className="design-option"
                          checked={design.id === designId}
                          onClick={() => onDesignChange(design.id)}
                          aria-label={design.name}
                        >
                          <DesignPreview
                            designId={design.id}
                            name={design.name}
                            type={design.type}
                          />
                          <span>{design.name}</span>
                        </ToggleButton>
                      ))}
                    </div>
                  </section>
                )}

                {step === 2 && (
                  <section className="builder-section customize-section">
                    <div className="section-heading">
                      <span className="step-index">03</span>
                      <h2>{text.editor.customize}</h2>
                    </div>
                    {selectedDesign?.type === "name" && (
                      <>
                        <label className="field-label" htmlFor="custom-name">
                          {text.editor.name}
                        </label>
                        <Input
                          id="custom-name"
                          value={customName}
                          maxLength={35}
                          placeholder={text.editor.namePlaceholder}
                          onChange={(_, data) => onNameChange(data.value)}
                        />
                      </>
                    )}
                    {selectedDesign?.type === "other" && (
                      <>
                        <label className="field-label" htmlFor="custom-breed">
                          {text.editor.breed}
                        </label>
                        <Input
                          id="custom-breed"
                          value={customName}
                          maxLength={40}
                          placeholder={text.editor.breedPlaceholder}
                          onChange={(_, data) => onNameChange(data.value)}
                        />
                        <p className="silhouette-request-hint">
                          {text.editor.breedHint}
                        </p>
                      </>
                    )}
                    <span className="field-label">{text.editor.color}</span>
                    <div
                      className="color-options"
                      role="radiogroup"
                      aria-label={text.editor.color}
                    >
                      {colors.map((color) => (
                        <button
                          key={color.id}
                          type="button"
                          className={`color-swatch ${colorId === color.id ? "is-selected" : ""}`}
                          style={
                            {
                              "--swatch-color": color.value,
                            } as React.CSSProperties
                          }
                          onClick={() => onColorChange(color.id)}
                          aria-label={color.name}
                          aria-pressed={colorId === color.id}
                          title={color.name}
                        />
                      ))}
                      <span className="color-name">
                        {colors.find((color) => color.id === colorId)?.name}
                      </span>
                    </div>
                    {error && (
                      <p className="form-error" role="alert">
                        {error}
                      </p>
                    )}
                  </section>
                )}
              </div>
            </DialogContent>
            <DialogActions>
              {editing && (
                <Button
                  appearance="subtle"
                  icon={<DeleteRegular />}
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                >
                  {text.remove}
                </Button>
              )}
              <Button appearance="secondary" onClick={onClose}>
                {commonText.cancel}
              </Button>
              {step > 0 && (
                <Button
                  appearance="secondary"
                  icon={<ArrowLeftRegular />}
                  type="button"
                  onClick={() => moveToStep(step - 1)}
                >
                  {text.editor.back}
                </Button>
              )}
              <Button
                appearance="primary"
                icon={step < 2 ? <ArrowRightRegular /> : undefined}
                type="submit"
              >
                {step < 2
                  ? commonText.continue
                  : editing
                    ? text.editor.save
                    : text.editor.add}
              </Button>
            </DialogActions>
            <Dialog open={confirmDelete} onOpenChange={(_, data) => setConfirmDelete(data.open)}>
              <DialogSurface>
                <DialogBody>
                  <DialogTitle>{text.removeTitle}</DialogTitle>
                  <DialogContent>{text.removeDescription}</DialogContent>
                  <DialogActions>
                    <Button appearance="secondary" onClick={() => setConfirmDelete(false)}>{commonText.cancel}</Button>
                    <Button appearance="primary" onClick={() => { setConfirmDelete(false); onDelete(); }}>{text.remove}</Button>
                  </DialogActions>
                </DialogBody>
              </DialogSurface>
            </Dialog>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
