CONSENT_Q = "Q64"

TO_REMOVE = {
    "Age": ["18-24", "25-34", "35-44"],
}

DEMENTIA_STAGES = {
    "2": "Mild Dementia",
    "3": "Moderate Dementia",
    "5": "Severe Dementia",
}

CAREGIVER_TYPES = {
    "Close family members (spouse, children)": "Close Family",
    "Extended family members (cousins, uncles/aunts, in-laws)": "Extended Family",
    "Friends/Neighbors": "Friends/Neighbors",
    "Professional caregivers (nurse, therapist)": "Professionals",
    "Other (please specify)": "Other",
}
DATA_TYPES = {
    "health data (e.g., heart rate, breathing rate, medication reminders)": "Health",
    "routine data (e.g., sleep patterns, meal timings)": "Routine",
    "location data (e.g., GPS location)": "Location",
    "home occupancy data (e.g., smart lock logs, motion sensor activity)": "Occupancy",
    "video data (security cameras feeds from shared areas, e.g., living room, front door)": "Video",
    "communication log data (e.g., phone calls logs, messages, social media - only logs, no content)": "Comm. Log",
}
DATA_ACCESS_RENAME = {
    "Full access 24/7Once you add the caregiver to the system, they can see both current and historical activities or data at any time.": "24/7",
    "Current data onlyThe added caregiver can only access current information (i.e., when they open the dashboard), such as current location, instead of current and historical.": "Real-Time",
    "Access with periodical approvalThe added caregiver needs to obtain your permission periodically (e.g., every week/month) before they can see the data.": "Periodical approval",
    "Request for approval every timeThe added caregiver can only see the data once after approval. If they need to see the data again, they need to obtain your approval again.": "Per request",
    "Access only in emergenciesThe added caregiver can have access only during urgent or life-threatening situations (e.g., when the fire alarm is triggered).": "Emergency only",
    "Never / I do not want to share dataThe added caregiver can never see the data.": "Never",
}
OVERRIDING_ACCESS_RENAME = {
    "Whenever they feel it is necessaryYou trust the caregiver to decide when access is needed without any additional approvals.": "Whenever",
    "Allow the change, but you will be notifiedThe caregiver can change the settings, but you will be notified about any changes made. If dissatisfied, you can also revoke their capability to change settings afterward.": "Optimistic",
    "With prior approval set in advanceThe caregiver can change the settings only after obtaining your prior approval. No changes can be made until you give your approval.": "Prior approval",
    "Only during emergenciesIf there is an emergency, then the caregiver can change the settings without prior approval.": "Emergency only",
    "Never / I do not want them to change the settingsThere are no circumstances where the caregiver should be able to change such settings.": "Never",
}

ATTN_Q = ["2_attn-check-1", "5_attn-check-2"]
ATTN_Q_ALL = ["2_attn-check-1", "2_attn-check-2", "3_attn-check-1", 
              "3_attn-check-2", "5_attn-check-1", "5_attn-check-2"]
ATTN_ANS = ["Rock", "Fanta"]

DEMOGRAPHIC_Q = ['Q51', 'Q52', 'Q99', 'Q116', 'Q55', 'Q94', 'Q95', 'Q95_8_TEXT', 'data-type']
DEMOGRAPHIC_Q_LABELS = ["Gender", "Age", "Education", "Household", "Dementia caring experience", 
                        "Elderly care experience", "Caring challenges", "Caring challenges (Text)",
                        "Data Types"]
CHALLENGES = {
    "Medications/doctor appointments": "Medications/Appointments",
    "Physical support for the older adult (e.g., eating, drinking, walking, hygiene)": "Physical support",
    "Mental support for the older adult": "Mental support",
    "Communication barriers": "Communication barriers",
    "Stress among the caregivers": "Caregiver stress",
    "Financial concerns": "Finance",
    "Information about dementia": "Information",
    "Others": "Other",
    "Prefer not to say": "Prefer not to say",
}

YN_ANS = ["Definitely not", "Probably not", "Might or might not", "Probably yes", "Definitely yes"]
COMFORT_ANS = ["Extremely uncomfortable", "Somewhat uncomfortable", "Neither comfortable nor uncomfortable", "Somewhat comfortable", "Extremely comfortable"]
DATA_ACCESS_ANS = DATA_ACCESS_RENAME.values()
OVERRIDING_ACCESS_ANS = OVERRIDING_ACCESS_RENAME.values()