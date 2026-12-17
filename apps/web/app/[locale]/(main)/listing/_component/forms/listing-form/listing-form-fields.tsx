"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";

import {
  DateFormField,
  OptionalSection,
  SelectFormField,
  TextareaFormField,
  TextFormField,
} from "@/components/form-fields";
import { MarkdownHint } from "@/components/markdown-hint";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { LocationPicker } from "@/lib/LocationPicker";
import {
  isRoomPropertyType,
  needsLandlordConsent,
} from "@hallomada/shared/listing-options";
import {
  formatLocalCalendarDate,
  homeDetailFields,
  listingModeValues,
  listingTypeValues,
  optionalListingFields,
  rentalKindValues,
  type ListingFormValues,
} from "./listing-form-schema";

export function ListingFormFields({
  form,
  photos,
}: {
  form: UseFormReturn<ListingFormValues>;
  photos: ReactNode;
}) {
  const t = useTranslations("listing");
  const label = (key: string) => t(key as Parameters<typeof t>[0]);
  const { control } = form;
  const [extraInput, setExtraInput] = useState("");

  const listingMode = useWatch({ control, name: "listingMode" });
  const propertyType = useWatch({ control, name: "propertyType" });
  const rentalKind = useWatch({ control, name: "rentalKind" });
  const availableFrom = useWatch({ control, name: "availableFrom" });
  const showMap = useWatch({ control, name: "showMap" });
  const description = useWatch({ control, name: "description" });
  const extras = useWatch({ control, name: "extras" }) ?? [];
  const { errors } = form.formState;
  const isRental = listingMode === "rent";
  // A room or a shared flat: whole-home details become optional extras.
  const isRoom = isRoomPropertyType(propertyType);
  const activeRentalKind = isRental ? rentalKind : undefined;
  const optionalHasError =
    optionalListingFields.some((name) => errors[name]) ||
    (isRoom && homeDetailFields.some((name) => errors[name]));
  // The sublet end date cannot be in the past.
  const [today] = useState(() => formatLocalCalendarDate(Date.now()));
  const contactChoiceMessage = t("form.validation.contactReq");

  const addExtra = () => {
    const trimmed = extraInput.trim();
    if (!trimmed || extras.includes(trimmed)) return;
    form.setValue("extras", [...extras, trimmed]);
    setExtraInput("");
  };

  const removeExtra = (index: number) =>
    form.setValue(
      "extras",
      extras.filter((_, i) => i !== index),
    );

  return (
    <div className="space-y-8">
      <FieldGroup className="space-y-4">
        <TextFormField
          control={control}
          name="title"
          label={t("form.labels.title")}
          placeholder={t("form.placeholders.title")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectFormField
            control={control}
            name="propertyType"
            label={t("form.labels.propertyType")}
            placeholder={t("form.placeholders.selectType")}
            options={listingTypeValues.map((value) => ({
              value,
              label: label(`labels.listingTypes.${value}`),
            }))}
            onValueChange={() => {
              // A room makes bedrooms, bathrooms and floor optional: check them
              // again so an error from an earlier submit does not stay on screen.
              if (form.formState.isSubmitted) {
                void form.trigger([...homeDetailFields, "area"]);
              }
            }}
          />
          <SelectFormField
            control={control}
            name="listingMode"
            label={t("form.labels.listingMode")}
            placeholder={t("form.placeholders.selectMode")}
            options={listingModeValues.map((value) => ({
              value,
              label: label(`labels.listingModes.${value}`),
            }))}
            onValueChange={(value) => {
              if (value === "sale") {
                form.setValue("deposit", "", { shouldDirty: true });
                form.setValue("rentalKind", undefined, { shouldDirty: true });
                form.setValue("availableUntil", "", { shouldDirty: true });
                form.setValue("landlordConsent", false, { shouldDirty: true });
              }
            }}
          />
        </div>
        {isRental && (
          <Controller
            name="rentalKind"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>{t("form.labels.rentalKind")}</FieldLabel>
                <RadioGroup
                  value={field.value ?? ""}
                  onValueChange={(value) => {
                    field.onChange(value);
                    // Each kind has its own agreement text: confirm it again.
                    form.setValue("landlordConsent", false, { shouldDirty: true });
                    if (value !== "sublet") {
                      form.setValue("availableUntil", "", { shouldDirty: true });
                    }
                  }}
                  className="gap-3"
                  aria-invalid={fieldState.invalid}
                >
                  {rentalKindValues.map((value) => (
                    <label
                      key={value}
                      htmlFor={`rental-kind-${value}`}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                    >
                      <RadioGroupItem
                        id={`rental-kind-${value}`}
                        value={value}
                        className="mt-0.5"
                      />
                      <span className="space-y-0.5">
                        <span className="block text-sm font-medium">
                          {t(`form.rentalKind.${value}.title`)}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {t(`form.rentalKind.${value}.text`)}
                        </span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        )}
        <TextFormField
          control={control}
          name="city"
          label={t("form.labels.city")}
          placeholder={t("form.placeholders.city")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextFormField
            control={control}
            name="price"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            label={t(listingMode === "sale" ? "form.labels.priceSale" : "form.labels.priceRent")}
          />
          <TextFormField
            control={control}
            name="area"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.1"
            label={t(isRoom ? "form.labels.roomArea" : "form.labels.area")}
          />
          {isRoom ? (
            <TextFormField
              control={control}
              name="flatmates"
              type="number"
              min="0"
              step="1"
              placeholder={t("form.placeholders.flatmates")}
              label={t("form.labels.flatmates")}
            />
          ) : (
            <HomeDetailFields form={form} optional={false} />
          )}
          <DateFormField
            control={control}
            name="availableFrom"
            label={t("form.labels.availableFrom")}
          />
          {activeRentalKind === "sublet" && (
            <DateFormField
              control={control}
              name="availableUntil"
              label={t("form.labels.availableUntil")}
              description={t("form.labels.availableUntilHint")}
              min={availableFrom && availableFrom > today ? availableFrom : today}
            />
          )}
        </div>
        {activeRentalKind && needsLandlordConsent(activeRentalKind) && (
          <Controller
            name="landlordConsent"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-start gap-3 rounded-lg border p-3">
                  <Checkbox
                    id="landlordConsent"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    aria-invalid={fieldState.invalid}
                    className="mt-0.5"
                  />
                  <FieldLabel
                    htmlFor="landlordConsent"
                    className="cursor-pointer font-normal leading-snug"
                  >
                    {t(`form.landlordConsent.${activeRentalKind}`)}
                  </FieldLabel>
                </div>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        )}
        <TextareaFormField
          control={control}
          name="description"
          label={t("form.labels.description")}
          placeholder={t("form.placeholders.description")}
          rows={6}
          className="min-h-32 resize-none"
          description={t("form.labels.descHint")}
          footer={
            <>
              <span className="text-xs tabular-nums text-muted-foreground">
                {description.length} {t("form.messages.chars")}
              </span>
              <MarkdownHint label={t("form.labels.markdownHint")} />
            </>
          }
        />
        {listingMode === "rent" && (
          <Controller
            name="rentalContact"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel>{t("form.labels.rentalContact")}</FieldLabel>
                <FieldDescription>
                  {t("form.labels.rentalContactHint")}
                </FieldDescription>
                <RadioGroup
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  className="gap-3"
                  aria-invalid={fieldState.invalid}
                >
                  {(["dossier", "contact"] as const).map((value) => (
                    <label
                      key={value}
                      htmlFor={`rental-contact-${value}`}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                    >
                      <RadioGroupItem
                        id={`rental-contact-${value}`}
                        value={value}
                        className="mt-0.5"
                      />
                      <span className="space-y-0.5">
                        <span className="block text-sm font-medium">
                          {t(`form.rentalContact.${value}.title`)}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {t(`form.rentalContact.${value}.text`)}
                        </span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        )}
        {photos}
        <Field>
          <FieldLabel>{t("form.labels.contactMethods")}</FieldLabel>
          <FieldDescription>
            {t("form.labels.contactMethodsHint")}
          </FieldDescription>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["contactPhone", "tel", "tel"],
              ["contactEmail", "email", "email"],
            ] as const
          ).map(([name, type, autoComplete]) => (
            <Controller
              key={name}
              name={name}
              control={control}
              render={({ field, fieldState }) => {
                // "Pick at least one" is reported once below, not per field.
                const invalid =
                  fieldState.invalid &&
                  fieldState.error?.message !== contactChoiceMessage;
                return (
                  <Field data-invalid={invalid}>
                    <FieldLabel htmlFor={name}>
                      {label(`form.labels.${name}`)}
                    </FieldLabel>
                    <Input
                      {...field}
                      id={name}
                      type={type}
                      autoComplete={autoComplete}
                      placeholder={label(`form.placeholders.${name}`)}
                      aria-invalid={invalid}
                    />
                    {invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                );
              }}
            />
          ))}
        </div>
        <FieldError
          errors={[errors.contactPhone, errors.contactEmail].filter(
            (error) => error?.message === contactChoiceMessage,
          )}
        />
      </FieldGroup>

      <OptionalSection
        title={t("form.sections.moreDetails")}
        description={t("form.sections.moreDetailsDesc")}
        forceOpen={optionalHasError}
      >
        <TextFormField
          control={control}
          name="neighborhood"
          label={t("form.labels.neighborhood")}
          placeholder={t("form.placeholders.neighborhood")}
        />
        {isRoom && (
          <div className="grid gap-4 sm:grid-cols-3">
            <HomeDetailFields form={form} optional />
          </div>
        )}
        {listingMode === "rent" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextFormField
              control={control}
              name="charges"
                  type="number"
              min="0"
              step="0.01"
              label={t("form.labels.charges")}
            />
            <TextFormField
              control={control}
              name="deposit"
                  type="number"
              min="0"
              step="0.01"
              label={t("form.labels.deposit")}
            />
          </div>
        )}
        <Controller
          name="pets"
          control={control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <div className="flex items-center gap-3">
                <Checkbox
                  id="pets"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <FieldLabel htmlFor="pets" className="cursor-pointer">
                  {t("form.labels.pets")}
                </FieldLabel>
              </div>
            </Field>
          )}
        />
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="listing-show-map">
              {t("form.labels.showMap")}
            </FieldLabel>
            <FieldDescription>{t("form.labels.mapDesc")}</FieldDescription>
          </FieldContent>
          <Switch
            id="listing-show-map"
            checked={showMap}
            onCheckedChange={(checked) => {
              form.setValue("showMap", checked, { shouldDirty: true });
              if (!checked) {
                form.setValue("location", undefined, { shouldDirty: true });
              }
            }}
          />
        </Field>
        {showMap && (
          <Controller
            name="location"
            control={control}
            render={({ field }) => (
              <Field>
                <FieldLabel>{t("form.labels.mapPosition")}</FieldLabel>
                <LocationPicker
                  value={field.value}
                  onChange={field.onChange}
                  onCityChange={(city) => form.setValue("city", city)}
                  privacyMode
                />
              </Field>
            )}
          />
        )}
        <Field>
          <FieldLabel>{t("form.labels_extra.extras")}</FieldLabel>
          <FieldDescription>{t("form.labels_extra.extrasDesc")}</FieldDescription>
          <div className="flex gap-2">
            <Input
              value={extraInput}
              onChange={(e) => setExtraInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addExtra();
                }
              }}
              placeholder={t("form.placeholders.extras")}
              autoComplete="off"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={addExtra}
              disabled={!extraInput.trim()}
            >
              <PlusIcon className="size-4" />
            </Button>
          </div>
          {extras.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {extras.map((extra, index) => (
                <span
                  key={extra}
                  className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm"
                >
                  {extra}
                  <button
                    type="button"
                    onClick={() => removeExtra(index)}
                    className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
                    aria-label={t("form.actions.removeExtra", { extra })}
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </Field>
      </OptionalSection>
    </div>
  );
}

/** Bedrooms, bathrooms and floor: required for a whole home, optional for a room. */
function HomeDetailFields({
  form,
  optional,
}: {
  form: UseFormReturn<ListingFormValues>;
  optional: boolean;
}) {
  const t = useTranslations("listing");
  const suffix = optional ? "Optional" : "";
  return (
    <>
      <TextFormField
        control={form.control}
        name="bedrooms"
        type="number"
        min="0"
        step="1"
        label={t(`form.labels.bedrooms${suffix}`)}
      />
      <TextFormField
        control={form.control}
        name="bathrooms"
        type="number"
        min="0"
        step="1"
        label={t(`form.labels.bathrooms${suffix}`)}
      />
      <TextFormField
        control={form.control}
        name="floor"
        type="number"
        step="1"
        label={t(`form.labels.floor${suffix}`)}
      />
    </>
  );
}
