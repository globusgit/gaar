"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PageHeader from "@/app/_components/PageHeader";

export default function EditOrganizationPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();

  const id = params?.id as string;

  const [loading, setLoading] = useState(false);

  const [countries, setCountries] = useState<any[]>([]);
  const [states, setStates] = useState<any[]>([]);

  const [designations, setDesignations] = useState<any[]>([]);
  const [industryTypes, setIndustryTypes] = useState<any[]>([]);
  const [modeOfRegistrations, setModeOfRegistrations] = useState<any[]>([]);
  const [orgTypes, setOrgTypes] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    orgName: "",
    contactName: "",
    contactDesignation: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    city: "",
    state: "",
    country: "",
    pincode: "",
    status: "",
    pan: "",
    gstNo: "",
    industryType: "",
    modeOfRegistration: "",
    orgType: "",
    regDate: "",
  });

  const ensureListItemValue = (items: any[], currentValue: string) => {
    const safeValue = (currentValue || "").trim();
    if (!safeValue) return items;

    const hasMatch = items.some(
      (item) =>
        String(item?.listItem ?? item?.value ?? item?.label ?? "")
          .trim()
          .toLowerCase() === safeValue.toLowerCase(),
    );

    if (hasMatch) return items;

    return [{ _id: `fallback-${safeValue}`, listItem: safeValue }, ...items];
  };

  const normalizeText = (value: string | null | undefined) =>
    String(value ?? "").trim();

  const ensureCountryStateValue = (items: any[], currentValue: string) => {
    const safeValue = normalizeText(currentValue);
    if (!safeValue) return items;

    const hasMatch = items.some((item) => {
      const itemValue = normalizeText(item?.value ?? item?.label ?? "");
      return itemValue.toLowerCase() === safeValue.toLowerCase();
    });

    if (hasMatch) return items;

    return [{ value: safeValue, label: safeValue }, ...items];
  };

  const matchesSelectValue = (optionValue: string | null | undefined, savedValue: string) => {
    return normalizeText(optionValue).toLowerCase() === normalizeText(savedValue).toLowerCase();
  };

  useEffect(() => {
    if (id) {
      fetchOrganization();
    }

    fetchCountries();
    fetchLists();
  }, [id]);

  // State options are loaded only when the selected country is known
  // to avoid race conditions with the organization record fetch.

  const fetchOrganization = async () => {
    try {
      const res = await fetch(`/api/organization/${id}`);

      if (!res.ok) {
        throw new Error("Failed to fetch organization");
      }

      const data = await res.json();

      const nextForm = {
        orgName: data.orgName || "",
        contactName: data.contactName || "",
        contactDesignation: data.contactDesignation || "",
        phone: data.phone || "",
        email: data.email || "",
        website: data.website || "",
        address: data.address || "",
        city: data.city || "",
        state: normalizeText(data.state),
        country: normalizeText(data.country),
        pincode: data.pincode || "",
        status: data.status || "",
        pan: data.pan || "",
        gstNo: data.gstNo || "",
        industryType: data.industryType || "",
        modeOfRegistration: data.modeOfRegistration || "",
        orgType: data.orgType || "",
        regDate: data.regDate
          ? new Date(data.regDate).toISOString().split("T")[0]
          : "",
      };

      setFormData(nextForm);
    } catch (error) {
      console.error(error);
    }
  };

  // Countries API
  const fetchCountries = async () => {
    try {
      const res = await fetch("/api/country-info");

      if (!res.ok) {
        console.error("Failed to fetch countries:", res.status);
        setCountries([]);
        return;
      }

      const data = await res.json();

      const mapped = Array.isArray(data)
        ? data.map((item: any) => ({
            value: item.country,
            label: item.country,
          }))
        : [];

      setCountries(mapped);
    } catch (error) {
      console.error(error);
    }
  };

    // States API based on country
  const fetchStates = async (country: string, selectedState = "") => {
    const fallbackState = normalizeText(selectedState || formData.state);

    try {
      const res = await fetch(`/api/country-info/states?country=${encodeURIComponent(country)}`);

      let mapped: any[] = [];

      if (res.ok) {
        const data = await res.json();
        mapped = Array.isArray(data)
          ? data
              .map((item: any) => ({
                value: normalizeText(item.state ?? item.value ?? item.label),
                label: normalizeText(item.state ?? item.label ?? item.value),
              }))
              .filter((item) => item.value)
          : [];
      }

      const hasSelectedState = !!fallbackState &&
        mapped.some((item) => matchesSelectValue(item.value, fallbackState));
      const selectedStateOption = mapped.find((item) =>
        matchesSelectValue(item.value, fallbackState),
      );

      if (fallbackState && !hasSelectedState) {
        mapped = [{ value: fallbackState, label: fallbackState }, ...mapped];
      }

      setStates(mapped);

      if (fallbackState && selectedStateOption) {
        setFormData((prev) => ({
          ...prev,
          state: selectedStateOption.value,
        }));
      } else if (fallbackState && !hasSelectedState) {
        setFormData((prev) => ({
          ...prev,
          state: fallbackState,
        }));
      }
    } catch (error) {
      console.error(error);
      const fallbackStates = fallbackState ? [{ value: fallbackState, label: fallbackState }] : [];
      setStates(fallbackStates);
      if (fallbackState) {
        setFormData((prev) => ({
          ...prev,
          state: fallbackState,
        }));
      }
    }
  };

  useEffect(() => {
    if (formData.country) {
      fetchStates(formData.country, formData.state);
    } else {
      setStates([]);
    }
  }, [formData.country, formData.state]);

  // Fetch dropdown lists
  const fetchLists = async () => {
    try {
      const orgId = session?.user?.orgId;
      const [designationRes, industryRes, modeRes, orgTypeRes] =
        await Promise.all([
          fetch(`/api/system-list?listName=DESIGNATION&orgId=${orgId}`),
          fetch(`/api/system-list?listName=INDUSTRY TYPE&orgId=${orgId}`),
          fetch(`/api/system-list?listName=REGISTRATION MODE&orgId=${orgId}`),
          fetch(`/api/system-list?listName=ORG TYPE&orgId=${orgId}`),
        ]);

      const designationData = await designationRes.json();
      const industryData = await industryRes.json();
      const modeData = await modeRes.json();
      const orgTypeData = await orgTypeRes.json();

      setDesignations(ensureListItemValue(normalizeList(designationData), formData.contactDesignation));
      setIndustryTypes(ensureListItemValue(normalizeList(industryData), formData.industryType));
      setModeOfRegistrations(ensureListItemValue(normalizeList(modeData), formData.modeOfRegistration));
      setOrgTypes(ensureListItemValue(normalizeList(orgTypeData), formData.orgType));
    } catch (error) {
      console.error(error);
    }
  };

  const normalizeList = (data: any) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;

    if (Array.isArray(data.data)) {
      if (Array.isArray(data.data[0])) return data.data[0];
      return data.data;
    }

    return [];
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setLoading(true);

      const res = await fetch(`/api/organization/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to update organization");
      }

      toast.success("Organization updated successfully");
      router.push("/organizations");
      router.refresh();
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Failed to update organization");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-2 sm:p-3 lg:p-4">
      <PageHeader title="Edit Organization" />
      <div className="bg-white shadow rounded-xl border border-cyan-100 p-6 mt-3">
        
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {/* Organization Name */}
          <div className="space-y-2">
            <Label>Organization Name</Label>

            <Input
              name="orgName"
              value={formData.orgName}
              onChange={handleChange}
              required
            />
          </div>

          {/* Contact Name */}
          <div className="space-y-2">
            <Label>Contact Name</Label>

            <Input
              name="contactName"
              value={formData.contactName}
              onChange={handleChange}
            />
          </div>

          {/* Contact Designation */}
          <div className="space-y-2">
            <Label>Contact Designation</Label>

            <Select
              value={formData.contactDesignation}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  contactDesignation: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Designation" />
              </SelectTrigger>
              <SelectContent>
                {designations.map((item: any) => (
                  <SelectItem key={item._id} value={item.listItem}>
                    {item.listItem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label>Phone</Label>

            <Input
              name="phone"
              value={formData.phone}
              onChange={handleChange}
            />
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label>Email</Label>

            <Input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          {/* Website */}
          <div className="space-y-2">
            <Label>Website</Label>

            <Input
              name="website"
              value={formData.website}
              onChange={handleChange}
            />
          </div>

          {/* City */}
          <div className="space-y-2">
            <Label>City</Label>

            <Input name="city" value={formData.city} onChange={handleChange} />
          </div>

          {/* Pincode */}
          <div className="space-y-2">
            <Label>Pincode</Label>

            <Input
              name="pincode"
              value={formData.pincode}
              onChange={handleChange}
            />
          </div>

          {/* Country Dropdown */}
          <div className="space-y-2">
            <Label>Country</Label>

            <Select
              value={formData.country || ""}
              onValueChange={async (value) => {
                setFormData((prev) => ({
                  ...prev,
                  country: value,
                  state: "",
                }));

                await fetchStates(value, "");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Country" />
              </SelectTrigger>

              <SelectContent>
                {countries.map((item: any) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* State Dropdown */}
          <div className="space-y-2">
            <Label>State</Label>

            <Select
              value={formData.state || ""}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  state: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select State" />
              </SelectTrigger>

              <SelectContent>
                {states.map((item: any) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Industry Type */}
          <div className="space-y-2">
            <Label>Industry Type</Label>

            <Select
              value={formData.industryType}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  industryType: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Industry Type" />
              </SelectTrigger>

              <SelectContent>
                {industryTypes.map((item: any) => (
                  <SelectItem key={item._id} value={item.listItem}>
                    {item.listItem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Mode of Registration */}
          <div className="space-y-2">
            <Label>Mode Of Registration</Label>

            <Select
              value={formData.modeOfRegistration}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  modeOfRegistration: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Mode" />
              </SelectTrigger>

              <SelectContent>
                {modeOfRegistrations.map((item: any) => (
                  <SelectItem key={item._id} value={item.listItem}>
                    {item.listItem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Organization Type */}
          <div className="space-y-2">
            <Label>Organization Type</Label>

            <Select
              value={formData.orgType}
              onValueChange={(value) =>
                setFormData((prev) => ({
                  ...prev,
                  orgType: value,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Organization Type" />
              </SelectTrigger>

              <SelectContent>
                {orgTypes.map((item: any) => (
                  <SelectItem key={item._id} value={item.listItem}>
                    {item.listItem}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Registration Date */}
          <div className="space-y-2">
            <Label>Registration Date</Label>

            <Input
              type="date"
              name="regDate"
              value={formData.regDate}
              onChange={handleChange}
            />
          </div>

          {/* PAN */}
          <div className="space-y-2">
            <Label>PAN</Label>

            <Input name="pan" value={formData.pan} onChange={handleChange} />
          </div>

          {/* GST */}
          <div className="space-y-2">
            <Label>GST No</Label>

            <Input
              name="gstNo"
              value={formData.gstNo}
              onChange={handleChange}
            />
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label>Status</Label>

            <Input
              name="status"
              value={formData.status}
              onChange={handleChange}
            />
          </div>

          {/* Address */}
          <div className="space-y-2 md:col-span-2">
            <Label>Address</Label>

            <Textarea
              name="address"
              value={formData.address}
              onChange={handleChange}
              rows={4}
            />
          </div>

          {/* Buttons */}
          <div className="sticky bottom-0 z-30 flex flex-col gap-3 border-t bg-white/95 py-3 pt-4 backdrop-blur sm:flex-row md:col-span-2">
            <Button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Organization"}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}