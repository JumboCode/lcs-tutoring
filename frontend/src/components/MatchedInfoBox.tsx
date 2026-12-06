import config from "../config.ts";
import { useState, useEffect, useRef } from "react";
import { Modal } from "react-bootstrap";
import { tuteeBoxProps, tutorBoxProps } from "../types";
import { IoIosArrowForward } from "react-icons/io";
import { BsEnvelope } from "react-icons/bs";
import { BsCheck2 } from "react-icons/bs";
import { BsPencil } from "react-icons/bs";
import Select from "react-select";
import FLAG from "../assets/images/admin_view/flag.svg";
import RED_FLAG from "../assets/images/admin_view/red_flag.svg";
import deleteIcon from "../assets/images/delete.svg";
import unmatch_pair from "../assets/images/approved_matches/unmatch_pair.svg";
import { useRaceConditionHandler } from "../hooks/useRaceConditionHandler";
import { useAuth } from "@clerk/clerk-react";

const STYLES = {
  colors: {
    textGray: "#888888",
    phoneGray: "#6B7280",
    evenBackground: "#FAFCFE",
    flaggedBackground: "black",
  },
  transitions: {
    arrow: "transform 0.3s",
    colors: "transition-colors duration-150",
  },
} as const;

export type EditedMatch = {
  matchId: number;
  flagged: boolean;
  sent_email: boolean;
  pair_date: string;
  inactive_date: string;
  tutor: tutorBoxProps;
  tutee: tuteeBoxProps;
};

type PersonOption = { value: string; label: string };

// "0" -> "Kindergarten", "3" -> "3rd grade", "7" -> "7th grade"
const gradeLabel = (g: string) =>
  g == "0"
    ? "Kindergarten"
    : `${g}${g == "1" ? "st" : g == "2" ? "nd" : g == "3" ? "rd" : "th"} grade`;

type MatchedInfoBoxProps = {
  tutee_props: tuteeBoxProps;
  tutor_props: tutorBoxProps;
  matchId: string;
  flagged: boolean;
  bgColor: string;
  pair_date: string;
  inactive_date?: string;
  isActive: boolean;
  sent_email: boolean;
  onUnpair?: (matchId: string) => void;
  onPermDelete?: (matchId: string) => void;
  onEdit?: (updatedMatch: EditedMatch) => void;
};

export default function MatchedInfoBoxbox_props({
  tutee_props,
  tutor_props,
  matchId,
  flagged,
  pair_date,
  inactive_date,
  isActive,
  sent_email,
  onUnpair,
  onPermDelete,
  onEdit,
}: MatchedInfoBoxProps) {
  const { first_name, last_name, email } = tutor_props;

  const {
    tutee_first_name,
    tutee_last_name,
    parent_first_name,
    parent_last_name,
    parent_email,
    tutoring_mode,
    special_needs,
    subjects,
    grade,
  } = tutee_props;
  const [isCurrentlyFlagged, setIsCurrentlyFlagged] = useState(flagged);
  const [showDescription, setShowDescription] = useState(false);
  const [isRotated, setIsRotated] = useState(false);
  const [emailSent, setEmailSent] = useState(sent_email);
  const [showStudentPopup, setShowStudentPopup] = useState(false);
  const [showParentPopup, setShowParentPopup] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [tutee_email, _] =
    useState(`<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;"><div style="text-align: center; margin-bottom: 20px;">
<h2 style="color: #4a4a4a;">New Tutor Match Confirmation</h2></div>
<p>Dear TUTEE_PARENT_NAME,</p>
<p>We are pleased to inform you that 
<strong>TUTEE_NAME</strong>
has been matched with a tutor. Your child's tutor will reach out to you directly within the next 48 hours to schedule your first session.</p>
<p>If you do not hear from the tutor within 48 hours, please let us know and we will follow up.</p>
<p>If you have any questions or concerns, please don't hesitate to contact us.</p>
<p>Sincerely,</p>
<p><strong>The LCSTutoring Team</strong></p>
</div>`);
  const [tutor_email, __] =
    useState(`<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
<div style="text-align: center; margin-bottom: 20px;">
<h2 style="color: #4a4a4a;">New Student Match Confirmation</h2></div>
<p>Dear TUTOR_NAME,</p>
<p>We are pleased to inform you that you have been matched with a new student, <strong>TUTEE_NAME</strong>. Please reach out to the student's parent to schedule your first tutoring session.</p>
<div style="background-color: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
<h3 style="margin-top: 0; color: #2c87c5;">Student Details</h3>
<p><strong>Name:</strong> TUTEE_NAME</p>
<p><strong>Grade:</strong> TUTEE_GRADE</p> <p><strong>Subjects:</strong> TUTEE_SUBJECTS</p>
<h3 style="color: #2c87c5;">Parent Details</h3>
<p><strong>Name:</strong> TUTEE_PARENT_NAME</p>
<p><strong>Email:</strong> <a href="mailto:TUTEE_PARENT_EMAIL">TUTEE_PARENT_EMAIL</a></p>
<p><strong>Phone:</strong> TUTEE_PARENT_PHONE</p>
</div>
<div style="background-color: #e9f7fd; padding: 15px; border-radius: 5px; margin: 20px 0;">
<h3 style="margin-top: 0; color: #2c87c5;">IMPORTANT NEXT STEPS</h3>
<ol>
<li>We notified the parent that you will be reaching out soon. Contact the parent within the next 48 hours to introduce yourself and arrange your first session.</li>
<li>If you don't hear back in a few days, send a follow-up email, and let us know.</li>
<li><strong>After scheduling your session, please email us with:</strong>
<ul><li>The scheduled date and time of your first session</li><li>The modality (virtual or in-person)</li></ul></li></ol></div>
<div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
<h3 style="margin-top: 0; color: #2c87c5;">TRACKING YOUR SERVICE HOURS</h3>
<p>Keep track of your service hours by joining LCS Tutoring on Tufts Civic Impact.</p>
<p><strong>To log hours:</strong></p>
<ol><li>Follow <a href="https://tufts.givepulse.com/group/293572-LCS-Tutoring">this link</a> and login to your Tufts account and request to join the group. We will approve your request.</li>
<li>Once approved, select <strong>add impact</strong> under the LCS Tutoring group, enter your tutoring hours each time you tutor and add impact!</li>
<li>You can create a timesheet within the impact to add multiple dates and the hours spent tutoring. This way we are able to keep track of the contributions LCS Tutoring makes on our surrounding community!</li></ol></div>
<p>If you have any questions or concerns, we've set up a folder with resources for specific subjects, tutoring guidelines and more! Just click <a href="https://drive.google.com/drive/folders/1-DxKNfydnWzsZcX_aLNTp1orkBEhjF9u?usp=sharing">here</a>.</p>
<p>If you still have questions, please feel free to contact us!</p>
<p>Sincerely,</p>
<p><strong>The LCSTutoring Team</strong></p></div>`);
  const [tutee_input, setTuteeInput] = useState(tutee_email);
  const [tutor_input, setTutorInput] = useState(tutor_email);
  const [showPermDeleteDialog, setShowPermDeleteDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showUnmatchDialog, setShowUnmatchDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [tutorOptions, setTutorOptions] = useState<PersonOption[]>([]);
  const [tuteeOptions, setTuteeOptions] = useState<PersonOption[]>([]);
  const [selectedTutorId, setSelectedTutorId] = useState(String(tutor_props.id));
  const [selectedTuteeId, setSelectedTuteeId] = useState(String(tutee_props.id));
  const [editOptionsLoading, setEditOptionsLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const { handleAsyncOperation: handleDeletePairOperation } =
    useRaceConditionHandler();
  const { handleAsyncOperation: handleUnmatchOperation } =
    useRaceConditionHandler();
  const { handleAsyncOperation: handleEmailOperation } =
    useRaceConditionHandler();
  const {handleAsyncOperation: handleEditOperation, isProcessing: isSavingEdit, } = 
    useRaceConditionHandler();

  const { getToken } = useAuth();

  const deletePair = async () => {
    await handleDeletePairOperation(async () => {
      try {
        setIsDropdownOpen(false);
        const token = await getToken();
        const response = await fetch(`${config.backendUrl}/delete-pair`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ pairId: matchId }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          alert(`Error: ${errorData.error || "Unknown error occurred"}`);
          return;
        }

        const data = await response.json();
        if (onUnpair) onUnpair(matchId);
        return data;
      } catch (error) {
        console.error("Error deleting pair:", error);
        throw error;
      }
    });
  };

  const unmatchPair = async () => {
    setIsDropdownOpen(false);
    await handleUnmatchOperation(async () => {
      try {
        const token = await getToken();
        const response = await fetch(`${config.backendUrl}/unmatch-pair`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ pairId: matchId }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          alert(`Error: ${errorData.error || "Could not unmatch this pair. Please try again."}`);
          return;
        }

        const data = await response.json();
        if (onUnpair) onUnpair(matchId);
        return data;
      } catch (error) {
        console.error("Error unmatching pair:", error);
        alert("Could not unmatch this pair. Check your connection and try again.");
      }
    });
  };

  const handlePermDelete = async () => {
    try {
      setIsDropdownOpen(false);
      const token = await getToken();
      const response = await fetch(
        `${config.backendUrl}/perm-delete-match/${matchId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Failed to permanently delete tutee");
      }

      const data = await response.json();
      if (onPermDelete) onPermDelete(matchId);
      return data;
    } catch (error) {
      console.error("Error permanently deleting tutee:", error);
      throw error;
    }
  };

    // Opens "Edit Pair" and loads who can be swapped in (unmatched only).
  // Current tutor/tutee are listed first so the admin can keep one.
  const openEditDialog = async () => {
    setIsDropdownOpen(false);
    setSelectedTutorId(String(tutor_props.id));
    setSelectedTuteeId(String(tutee_props.id));
    setEditError(null);
    setShowEditDialog(true);
    setEditOptionsLoading(true);
    try {
      const token = await getToken();
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const [tutorRes, tuteeRes] = await Promise.all([
        fetch(`${config.backendUrl}/unmatched-tutors`, { headers }),
        fetch(`${config.backendUrl}/unmatched-tutees`, { headers }),
      ]);
      if (!tutorRes.ok || !tuteeRes.ok) {
        throw new Error("Failed to load unmatched tutors/tutees");
      }
      const tutorData = await tutorRes.json();
      const tuteeData = await tuteeRes.json();

      const currentTutor: PersonOption = {
        value: String(tutor_props.id),
        label: `${first_name} ${last_name} (current)`,
      };
      // a tutor shows up once per open spot, so de-dupe by id
      const seenTutors = new Set([currentTutor.value]);
      const otherTutors: PersonOption[] = [];
      for (const row of tutorData.unmatchedTutors as { tutor: tutorBoxProps }[]) {
        const id = String(row.tutor.id);
        if (seenTutors.has(id)) continue;
        seenTutors.add(id);
        otherTutors.push({
          value: id,
          label: `${row.tutor.first_name} ${row.tutor.last_name} (${row.tutor.email})`,
        });
      }

      const currentTutee: PersonOption = {
        value: String(tutee_props.id),
        label: `${tutee_first_name} ${tutee_last_name} (current)`,
      };
      const seenTutees = new Set([currentTutee.value]);
      const otherTutees: PersonOption[] = [];
      for (const tutee of tuteeData.unmatchedTutees as tuteeBoxProps[]) {
        const id = String(tutee.id);
        if (seenTutees.has(id)) continue;
        seenTutees.add(id);
        otherTutees.push({
          value: id,
          label: `${tutee.tutee_first_name} ${tutee.tutee_last_name} (${gradeLabel(String(tutee.grade))})`,
        });
      }

      const byLabel = (a: PersonOption, b: PersonOption) =>
        a.label.localeCompare(b.label);
      setTutorOptions([currentTutor, ...otherTutors.sort(byLabel)]);
      setTuteeOptions([currentTutee, ...otherTutees.sort(byLabel)]);
    } catch (error) {
      console.error("Error loading edit options:", error);
      setEditError("Couldn't load unmatched tutors and tutees. Try again.");
    } finally {
      setEditOptionsLoading(false);
    }
  };

  const tutorChanged = selectedTutorId !== String(tutor_props.id);
  const tuteeChanged = selectedTuteeId !== String(tutee_props.id);

  const saveEdit = async () => {
    await handleEditOperation(async () => {
      try {
        setEditError(null);
        const token = await getToken();
        const response = await fetch(`${config.backendUrl}/edit-pair`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            pairId: matchId,
            tutorId: tutorChanged ? selectedTutorId : undefined,
            tuteeId: tuteeChanged ? selectedTuteeId : undefined,
          }),
        });
        const data = await response.json();
        if (!response.ok) {
          setEditError(data.error || "Failed to edit match");
          return;
        }
        setShowEditDialog(false);
        if (onEdit) onEdit(data);
      } catch (error) {
        console.error("Error editing pair:", error);
        setEditError("Failed to edit match");
      }
    });
  };

  const handleToggleDescription = () => {
    setShowDescription(!showDescription);
    setIsRotated(!isRotated);
  };

  const handleSendEmail = async () => {
    await handleEmailOperation(async () => {
      try {
        const token = await getToken();
        const response = await fetch(`${config.backendUrl}/email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            matchId: matchId,
            tutorName: `${first_name} ${last_name}`,
            tutorEmail: tutor_props.email,
            tuteeName: `${tutee_first_name} ${tutee_last_name}`,
            tuteeParentName: `${parent_first_name} ${parent_last_name}`,
            tuteeParentEmail: tutee_props.parent_email,
            tuteeParentPhone: tutee_props.parent_phone,
            tuteeSubjects: tutee_props.subjects,
            tuteeGrade: tutee_props.grade,
            tuteeMessage: tutee_input,
            tutorMessage: tutor_input,
          }),
        });

        const data = await response.json();
        setEmailSent(true);
        return data;
      } catch (error) {
        console.error("Error emailing pair:", error);
        throw error;
      }
    });
  };

  const handleToggleFlag = async () => {
    try {
      const token = await getToken();
      const response = await fetch(`${config.backendUrl}/flag/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ matchId: matchId }),
      });
      if (response.ok) {
        setIsCurrentlyFlagged(!isCurrentlyFlagged);
        setIsDropdownOpen(false);
      }
    } catch (error) {
      console.error("Error:", error);
    }
  };

  // Turns grade numbers into readable text, e.g. "0" -> "Kindergarten", "3" -> "3rd"
  const formatGrade = (g: string) =>
    g == "0" ? "Kindergarten" : g == "1" ? "1st" : g == "2" ? "2nd" : g == "3" ? "3rd" : `${g}th`;

  // Fills placeholders like TUTEE_NAME with this match's real info.
  // Returns the filled email + a list of placeholders we had no data for.
  const fillTemplate = (template: string) => {
    const values: [string, string | undefined][] = [
      // TUTEE_PARENT_NAME must come before TUTEE_NAME, otherwise
      // replacing TUTEE_NAME would break the middle of TUTEE_PARENT_NAME
      ["TUTEE_PARENT_NAME", `${parent_first_name ?? ""} ${parent_last_name ?? ""}`.trim()],
      ["TUTEE_PARENT_EMAIL", parent_email],
      ["TUTEE_PARENT_PHONE", tutee_props.parent_phone],
      ["TUTEE_NAME", `${tutee_first_name ?? ""} ${tutee_last_name ?? ""}`.trim()],
      ["TUTEE_GRADE", grade ? formatGrade(String(grade)) : undefined],
      ["TUTEE_SUBJECTS", subjects?.join(", ")],
      ["TUTOR_NAME", `${first_name ?? ""} ${last_name ?? ""}`.trim()],
    ];
    let out = template;
    const missing: string[] = [];
    for (const [placeholder, value] of values) {
      if (!out.includes(placeholder)) continue;   // not used in this email
      if (!value) { missing.push(placeholder); continue; } // leave it visible
      out = out.split(placeholder).join(value);
    }
    return { out, missing };
  };

  const [missingFields, setMissingFields] = useState<string[]>([]);

  // Opening modal when clicking "Send Email" button — now pre-filled
  const openModal = () => {
    setIsDropdownOpen(false);
    const tutee = fillTemplate(tutee_email);
    const tutor = fillTemplate(tutor_email);
    setTuteeInput(tutee.out);
    setTutorInput(tutor.out);
    setMissingFields([...new Set([...tutee.missing, ...tutor.missing])]);
    setModalVisible(true);
  };

  // Closing when admin clicks outside the modal or clicks the close button
  const closeModal = () => {
    setModalVisible(false);
    setTuteeInput(tutee_email);
    setTutorInput(tutor_email);
  };

  // Closing modal and sending email when admin clicks "Submit" button
  const closeAndSubmitModal = () => {
    setModalVisible(false);
    handleSendEmail();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className={`${
        isCurrentlyFlagged && isActive
          ? "bg-red-50"
          : "odd:bg-white even:bg-gray-50"
      } w-full h-auto border-b text-left transition-colors`}
    >
      <table className="table-fixed w-full">
        <thead>
          <tr className={`h-[80px] border-b`}>
            <th className="w-1/5 px-3 font-normal">
              {isCurrentlyFlagged && isActive && (
                <img src={RED_FLAG} className="w-4 h-4 inline-block mr-2" />
              )}
              <div className="flex flex-col">
                {inactive_date && (
                  <span className="font-medium">Inactive {inactive_date}</span>
                )}
                <span className="text-gray-500">Active {pair_date}</span>
              </div>
            </th>
            <th className="w-1/5 font-normal">
              <p>
                {first_name} {last_name}
              </p>
              <div className="text-[#888888] relative flex items-center gap-x-2">
                <div className="flex-shrink-0">
                  <BsEnvelope />
                </div>
                <p
                  className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap"
                  onMouseEnter={() => setShowStudentPopup(true)}
                  onMouseLeave={() => setShowStudentPopup(false)}
                >
                  {email}
                </p>
                {showStudentPopup && (
                  <div className="absolute top-full mt-2 w-auto p-2 bg-white border border-gray-300 shadow-lg">
                    {email}
                  </div>
                )}
              </div>
            </th>
            <th className="w-1/5 font-normal">
              <p>
                {tutee_first_name} {tutee_last_name}
              </p>
              <div className="text-[#888888] relative flex items-center gap-x-2">
                <div className="flex-shrink-0">
                  <BsEnvelope />
                </div>
                <p
                  className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap"
                  onMouseEnter={() => setShowParentPopup(true)}
                  onMouseLeave={() => setShowParentPopup(false)}
                >
                  {parent_email}
                </p>
                {showParentPopup && (
                  <div className="absolute top-full mt-2 w-auto p-2 bg-white border border-gray-300 shadow-lg">
                    {parent_email}
                  </div>
                )}
              </div>
            </th>
            <th className="w-1/5">
              <div className="flex flex-grow justify-center items-center">
                {isActive && (
                  <button
                    onClick={openModal}
                    disabled={emailSent}
                    className={`w-[150px] flex justify-center items-center rounded-full border-2 text-sm py-2 transition-colors duration-150 ${
                      emailSent
                        ? "bg-gray-200 border-gray-400 text-gray-500 cursor-not-allowed"
                        : "border-[#1F3A68] text-[#1F3A68] bg-[#f1f7fd] hover:bg-[#e5f1fc]"
                    }`}
                  >
                    {emailSent ? (
                      <BsCheck2 size={20} />
                    ) : (
                      <BsEnvelope size={20} />
                    )}

                    <p className="font-medium ml-2">
                      {emailSent ? "Sent Email" : "Send Email"}
                    </p>
                  </button>
                )}
                {!isActive && <span className="font-normal">N/A</span>}
              </div>
            </th>
            <Modal
              show={modalVisible}
              onHide={closeModal}
              size="lg"
              aria-labelledby="contained-modal-title-vcenter"
              centered
            >
              <Modal.Header closeButton>
                <Modal.Title>Edit Email</Modal.Title>
              </Modal.Header>
              <Modal.Body>
                {missingFields.length > 0 && (
                  <div className="bg-yellow-100 border border-yellow-400 text-yellow-800 p-3 rounded mb-3">
                    Missing info for: {missingFields.join(", ")}. Fill these in below before sending.
                  </div>
                )}
                <span className="font-bold block text-center text-xl">
                  Tutee
                </span>
                <textarea
                  value={tutee_input}
                  onChange={(e) => {
                    setTuteeInput(e.target.value);
                  }}
                  className="w-full h-96 font-mono border p-2 rounded mb-2"
                />
                <span className="font-bold block text-center text-xl">
                  Tutor
                </span>
                <textarea
                  value={tutor_input}
                  onChange={(e) => {
                    setTutorInput(e.target.value);
                  }}
                  className="w-full h-96 font-mono border p-2 rounded mb-2"
                />
              </Modal.Body>
              <Modal.Footer>
                <button
                  onClick={closeAndSubmitModal}
                  className="bg-[#4e6ca3] text-white px-4 py-2 rounded hover:bg-[#3755a7]"
                >
                  Send
                </button>
              </Modal.Footer>
            </Modal>
            <th className="w-1/5">
              <div className="flex items-center justify-center flex-row">
                <button
                  className="flex items-center text-[#888888] hover:text-gray-600"
                  onClick={handleToggleDescription}
                >
                  <div
                    style={{
                      transition: STYLES.transitions.arrow,
                    }}
                    className={`transform ${isRotated ? "rotate-90" : ""}`}
                  >
                    <IoIosArrowForward size={20} />
                  </div>
                  <span className="ml-2 p-0 font-normal">Details</span>
                </button>

                {isActive && (
                  <div className="relative">
                    <button
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      className="mb-2 ml-5 p-0 text-lg text-gray-400"
                    >
                      ...
                      <div
                        className={`transition-transform duration-300 ${
                          isDropdownOpen ? "scale-y-[-1]" : "scale-y-[1]"
                        }`}
                      ></div>
                    </button>
                    {isDropdownOpen && (
                      <div className="absolute z-50 flex flex-col whitespace-nowrap transform -translate-x-14 translate-y-2 text-gray-700 bg-white border border-gray-200 rounded-md shadow-lg">
                        {emailSent && (
                          <button
                            onClick={handleToggleFlag}
                            className="flex items-center hover:bg-gray-100 cursor-pointer px-3 py-2"
                          >
                            {isCurrentlyFlagged ? (
                              <>
                                <img
                                  src={RED_FLAG}
                                  className="w-4 h-4 inline-block mr-2"
                                />
                                <span>Unflag</span>
                              </>
                            ) : (
                              <>
                                <img
                                  src={FLAG}
                                  className="w-4 h-4 inline-block mr-2"
                                />
                                Flag
                              </>
                            )}
                          </button>
                        )}
                        <button
                          className="flex items-center hover:bg-gray-100 px-3 py-2 min-w-max"
                          onClick={openEditDialog}
                        >
                          <BsPencil className="w-4 h-4 inline-block mr-2" />
                          <span>Edit Pair</span>
                        </button>
                        <button                
                          className="flex items-center hover:bg-gray-100 px-3 py-2 min-w-max"
                          onClick={() => setShowUnmatchDialog(true)}
                        >
                          <img
                            src={unmatch_pair}
                            className="w-4 h-4 inline-block mr-2"
                          />
                          <span>Unmatch Pair</span>
                        </button>
                        <button
                          className="flex items-center hover:bg-gray-100 px-3 py-2 min-w-max"
                          onClick={() => setShowUnmatchDialog(true)}
                        >
                          <img
                            src={unmatch_pair}
                            className="w-4 h-4 inline-block mr-2"
                          />
                          <span>Unmatch Pair</span>
                        </button>
                        <button
                          className="flex items-center hover:bg-gray-100 px-3 py-2"
                          onClick={() => setShowDeleteDialog(true)}
                        >
                          <img
                            src={deleteIcon}
                            className="w-4 h-4 inline-block mr-2"
                          />
                          <span>Delete Pair</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {!isActive && (
                  <div className="relative">
                    <button
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      className="mb-2 ml-5 p-0 text-lg text-gray-400"
                    >
                      ...
                      <div
                        className={`transition-transform duration-300 ${
                          isDropdownOpen ? "scale-y-[-1]" : "scale-y-[1]"
                        }`}
                      ></div>
                    </button>
                    {isDropdownOpen && (
                      <div className="absolute right-0 mt-1 bg-white rounded shadow min-w-[170px] z-50">
                        <button
                          className="flex flex-row w-full px-3 py-2 text-left text-sm hover:bg-gray-100"
                          onClick={() => setShowPermDeleteDialog(true)}
                        >
                          <img
                            src={deleteIcon}
                            className="w-4 h-4 inline-block mr-2"
                          />
                          Permanently Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </th>
          </tr>
        </thead>
        {showDescription && (
          <tbody className="bg-inherit">
            <tr className={`h-[35px] bg-gray-100/50 border-b`}>
              <td className="text-gray-400 px-3 w-1/5">Subject</td>
              <td className="text-gray-400 w-1/5">Grade</td>
              <td className="text-gray-400 w-1/5">Special Needs</td>
              <td className="text-gray-400 w-1/5">Tutoring Mode</td>
              <td className="text-gray-400 w-1/5"></td>
            </tr>
            <tr className={`h-[55px] border-b`}>
              <td className="px-3 w-1/5">{subjects.join(", ")}</td>
              <td className="w-1/5">
                {grade == "0"
                  ? "Kindergarten"
                  : grade == "1"
                  ? "1st"
                  : grade == "2"
                  ? "2nd"
                  : grade == "3"
                  ? "3rd"
                  : grade + "th"}
              </td>
              <td className="w-1/5">{special_needs ? special_needs : "No"}</td>
              <td className="w-1/5">{tutoring_mode}</td>
            </tr>
          </tbody>
        )}
      </table>

      <Modal
        show={showEditDialog}
        onHide={() => setShowEditDialog(false)}
        aria-labelledby="edit-pair-modal-title"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title id="edit-pair-modal-title">Edit Pair</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-gray-600 mb-4 text-sm">
            Swap in an unmatched tutor, tutee, or both. Whoever you swap out
            goes back to unmatched, and you'll need to send the match email
            again.
          </p>
          <label className="block font-medium mb-1" htmlFor={`edit-tutor-${matchId}`}>
            Tutor
          </label>
          <Select
            inputId={`edit-tutor-${matchId}`}
            options={tutorOptions}
            value={tutorOptions.find((o) => o.value === selectedTutorId) ?? null}
            onChange={(option) =>
              option && setSelectedTutorId((option as PersonOption).value)
            }
            isLoading={editOptionsLoading}
            isDisabled={editOptionsLoading || isSavingEdit}
            placeholder="Search tutors..."
            menuPortalTarget={document.body}
            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
            className="mb-4"
          />
          <label className="block font-medium mb-1" htmlFor={`edit-tutee-${matchId}`}>
            Tutee
          </label>
          <Select
            inputId={`edit-tutee-${matchId}`}
            options={tuteeOptions}
            value={tuteeOptions.find((o) => o.value === selectedTuteeId) ?? null}
            onChange={(option) =>
              option && setSelectedTuteeId((option as PersonOption).value)
            }
            isLoading={editOptionsLoading}
            isDisabled={editOptionsLoading || isSavingEdit}
            placeholder="Search tutees..."
            menuPortalTarget={document.body}
            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
          />
          {editError && (
            <div className="bg-red-50 border border-red-300 text-red-700 p-3 rounded mt-4 text-sm">
              {editError}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button
            className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
            onClick={() => setShowEditDialog(false)}
          >
            Cancel
          </button>
          <button
            className={`px-4 py-2 rounded text-white ${
              (tutorChanged || tuteeChanged) && !isSavingEdit
                ? "bg-[#6a7eae] hover:bg-[#313F60]"
                : "bg-gray-300 cursor-not-allowed"
            }`}
            onClick={saveEdit}
            disabled={!(tutorChanged || tuteeChanged) || isSavingEdit}
          >
            {isSavingEdit ? "Saving..." : "Save"}
          </button>
        </Modal.Footer>
      </Modal>

      {showUnmatchDialog && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-[90%] max-w-md text-center">
            <h2 className="text-lg font-semibold mb-4">Confirm Unmatch</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to unmatch this pair?
            </p>
            <div className="flex justify-center gap-4">
              <button
                className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
                onClick={() => setShowUnmatchDialog(false)}
              >
                No
              </button>
              <button
                className="px-4 py-2 rounded bg-[#6a7eae] text-white hover:bg-[#313F60]"
                onClick={() => {
                  unmatchPair();
                  setShowUnmatchDialog(false);
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {showDeleteDialog && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-[90%] max-w-md text-center">
            <h2 className="text-lg font-semibold mb-4">Confirm Delete</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this pair?
            </p>
            <div className="flex justify-center gap-4">
              <button
                className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
                onClick={() => setShowDeleteDialog(false)}
              >
                No
              </button>
              <button
                className="px-4 py-2 rounded bg-[#6a7eae] text-white hover:bg-[#313F60]"
                onClick={() => {
                  deletePair();
                  setShowDeleteDialog(false);
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {showPermDeleteDialog && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl w-[90%] max-w-md text-center">
            <h2 className="text-lg font-semibold mb-4">
              Confirm Permanent Delete
            </h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to permanently delete this pair?
            </p>
            <div className="flex justify-center gap-4">
              <button
                className="px-4 py-2 rounded bg-gray-300 hover:bg-gray-400"
                onClick={() => setShowPermDeleteDialog(false)}
              >
                No
              </button>
              <button
                className="px-4 py-2 rounded bg-[#6a7eae] text-white hover:bg-[#313F60]"
                onClick={() => {
                  handlePermDelete();
                  setShowPermDeleteDialog(false);
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
