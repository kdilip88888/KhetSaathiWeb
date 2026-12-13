import type {
  AssistantStatus,
  ChecklistItemKey,
  EvidenceShotType,
  LanguageCode,
} from '../types/khetsaathi';

export const EVIDENCE_SHOT_ORDER: EvidenceShotType[] = [
  'wide_field',
  'damage_closeup',
  'boundary_marker',
  'sign_of_event',
  'crop_identity',
];

export const EVIDENCE_SHOT_LABELS: Record<
  EvidenceShotType,
  Record<LanguageCode, { title: string; hint: string }>
> = {
  wide_field: {
    en: { title: 'Wide Field', hint: 'Show broad view of the damaged field' },
    hi: { title: 'पूरा खेत (Wide Field)', hint: 'खराब हुए पूरे खेत का दृश्य दिखाएँ' },
    mr: { title: 'संपूर्ण शेत (Wide Field)', hint: 'बाधित झालेल्या संपूर्ण शेताचे दृश्य दाखवा' },
  },
  damage_closeup: {
    en: { title: 'Damage Close-Up', hint: 'Hold camera close to damaged crop/pods' },
    hi: { title: 'नुकसान का क्लोज़-अप', hint: 'खराब पौधों/फसल को पास से दिखाएँ' },
    mr: { title: 'नुकसानीचा क्लोज-अप', hint: 'खराब झालेल्या पिकाजवळ कॅमेरा धरा' },
  },
  boundary_marker: {
    en: { title: 'Boundary Marker', hint: 'Show field bund, corner, or marker' },
    hi: { title: 'खेत की मेड़ / सीमा', hint: 'खेत की मेड़ या सीमा चिह्न दिखाएँ' },
    mr: { title: 'शेताची बांध / सीमा', hint: 'शेताचा बांध किंवा सीमेची खूण दाखवा' },
  },
  sign_of_event: {
    en: { title: 'Sign of the Event', hint: 'Show waterlogging, hail marks, or lodging' },
    hi: { title: 'घटना का प्रमाण', hint: 'जलभराव, ओले या गिरी हुई फसल दिखाएँ' },
    mr: { title: 'घटनेचे चिन्ह', hint: 'पाणी साचणे, गारपीट किंवा झोपलेले पीक दाखवा' },
  },
  crop_identity: {
    en: { title: 'Crop Identity', hint: 'Clear view identifying the sown crop' },
    hi: { title: 'फसल की पहचान', hint: 'बोई गई फसल स्पष्ट रूप से दिखाएँ' },
    mr: { title: 'पिकाची ओळख', hint: 'पेरलेले पीक स्पष्ट दिसेल असे दाखवा' },
  },
};

export const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  speechLang: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिंदी', speechLang: 'hi-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', speechLang: 'mr-IN' },
];

export const CHECKLIST_ORDER: ChecklistItemKey[] = [
  'farmer_name',
  'village_district',
  'khasra_number',
  'policy_number',
  'insured_crop',
  'loss_cause',
  'loss_date',
  'affected_area_pct',
  'crop_damage_media',
  'farmer_confirmation',
];

export const CHECKLIST_LABELS: Record<
  ChecklistItemKey,
  Record<LanguageCode, { title: string; hint: string }>
> = {
  farmer_name: {
    en: { title: 'Farmer Name', hint: 'Asked first — full name of the farmer' },
    hi: { title: 'किसान का नाम', hint: 'सबसे पहले पूछा जाएगा — किसान का पूरा नाम' },
    mr: { title: 'शेतकऱ्याचे नाव', hint: 'प्रथम विचारले जाईल — शेतकऱ्याचे पूर्ण नाव' },
  },
  village_district: {
    en: { title: 'Village & District', hint: 'Village, taluka, and district' },
    hi: { title: 'गाँव और जिला', hint: 'गाँव, तहसील और जिला' },
    mr: { title: 'गाव आणि जिल्हा', hint: 'गाव, तालुका आणि जिल्हा' },
  },
  khasra_number: {
    en: { title: 'Khasra / Survey No.', hint: 'Land plot survey/khasra number' },
    hi: { title: 'खसरा / सर्वे नंबर', hint: 'खेत का खसरा या सर्वे नंबर' },
    mr: { title: 'गट / खसरा क्रमांक', hint: 'शेताचा गट किंवा खसरा क्रमांक' },
  },
  policy_number: {
    en: { title: 'PMFBY Policy No.', hint: 'Crop insurance policy number' },
    hi: { title: 'पीएमएफबीवाई पॉलिसी नं.', hint: 'फसल बीमा पॉलिसी नंबर' },
    mr: { title: 'पीएमएफबीवाय पॉलिसी क्र.', hint: 'पीक विमा पॉलिसी क्रमांक' },
  },
  insured_crop: {
    en: { title: 'Insured Crop', hint: 'Sown crop covered under policy' },
    hi: { title: 'बीमित फसल', hint: 'खेत में बोई गई बीमित फसल' },
    mr: { title: 'विमा उतरवलेले पीक', hint: 'शेतात पेरलेले विमा उतरवलेले पीक' },
  },
  loss_cause: {
    en: { title: 'Cause of Crop Loss', hint: 'Hailstorm, unseasonal rain, flood, etc.' },
    hi: { title: 'नुकसान का कारण', hint: 'ओलावृष्टि, बेमौसम बारिश, बाढ़ आदि' },
    mr: { title: 'नुकसानीचे कारण', hint: 'गारपीट, अवकाळी पाऊस, पूर इ.' },
  },
  loss_date: {
    en: { title: 'Date of Loss Event', hint: 'When damage occurred' },
    hi: { title: 'नुकसान की तारीख', hint: 'फसल खराब होने की तारीख' },
    mr: { title: 'नुकसानीची तारीख', hint: 'नुकसान झाल्याची तारीख' },
  },
  affected_area_pct: {
    en: { title: 'Affected Area (%)', hint: 'Estimated damaged area percentage' },
    hi: { title: 'प्रभावित क्षेत्र (%)', hint: 'अनुमानित खराब हुआ हिस्सा' },
    mr: { title: 'बाधित क्षेत्र (%)', hint: 'अंदाजे नुकसान झालेले क्षेत्र' },
  },
  crop_damage_media: {
    en: { title: 'Evidence Mode (Crop Video & Shots)', hint: 'Opens after Step 8 — show 5 guided shots via rear camera' },
    hi: { title: 'एविडेंस मोड (लाइव फसल वीडियो)', hint: 'चरण 8 के बाद खुलेगा — कैमरे से 5 दृश्य दिखाएँ' },
    mr: { title: 'एव्हिडन्स मोड (लाइव्ह पीक व्हिडिओ)', hint: 'टप्पा 8 नंतर उघडेल — कॅमेऱ्याने 5 दृश्ये दाखवा' },
  },
  farmer_confirmation: {
    en: { title: 'Final Readback Consent', hint: 'Clear "Yes" after summary readback' },
    hi: { title: 'अंतिम पुष्टि (हाँ)', hint: 'पूरी जानकारी सुनकर स्पष्ट हाँ कहें' },
    mr: { title: 'अंतिम संमती (हो)', hint: 'संपूर्ण माहिती ऐकून स्पष्ट हो म्हणा' },
  },
};

export const STATUS_LABELS: Record<AssistantStatus, Record<LanguageCode, string>> = {
  idle: {
    en: 'Ready',
    hi: 'तैयार • Ready',
    mr: 'तयार • Ready',
  },
  connecting: {
    en: 'Connecting',
    hi: 'जुड़ रहा है • Connecting',
    mr: 'जोडत आहे • Connecting',
  },
  listening: {
    en: 'Listening',
    hi: 'सुन रहा है • Listening',
    mr: 'ऐकत आहे • Listening',
  },
  speaking: {
    en: 'Speaking',
    hi: 'बोल रहा है • Speaking',
    mr: 'बोलत आहे • Speaking',
  },
  interrupted: {
    en: 'Interrupted',
    hi: 'रोका गया • Interrupted',
    mr: 'थांबवले • Interrupted',
  },
  error: {
    en: 'Error',
    hi: 'त्रुटि • Error',
    mr: 'त्रुटी • Error',
  },
};

export const UI_COPY: Record<
  LanguageCode,
  {
    homeGreeting: string;
    homeSubtitle: string;
    talkToKhetSaathi: string;
    talkSubtext: string;
    quickActionsTitle: string;
    newClaimTitle: string;
    newClaimDesc: string;
    checkStatusTitle: string;
    checkStatusDesc: string;
    freshIntakeTitle: string;
    freshIntakeDesc: string;
    savedClaimsCountLabel: string;
    voiceAssistantTitle: string;
    activePromptTitle: string;
    interruptAgent: string;
    continueNudge: string;
    toolCallsTitle: string;
    noToolCallsYet: string;
    checklistTitle: string;
    backHome: string;
    startMicPrompt: string;
    stopSession: string;
    tapToSpeak: string;
    existingClaimsHeading: string;
    noExistingClaims: string;
    clearClaims: string;
    mediaModalContinueBtn: string;
    closeModal: string;
    mediaTitle: string;
    mediaHint: string;
    livePhotoRequiredNotice: string;
    livePhotoVerifiedNotice: string;
    uploadMediaBtn: string;
    liveCameraBtn: string;
    takePhotoBtn: string;
    recordVideoBtn: string;
    stopVideoBtn: string;
    closeCameraBtn: string;
  }
> = {
  en: {
    homeGreeting: 'Namaste, Kisan Mitra',
    homeSubtitle: 'Fresh crop loss intake starts by asking your name first.',
    talkToKhetSaathi: 'Talk to KhetSaathi',
    talkSubtext: 'Tap to start calm voice crop-loss reporting',
    quickActionsTitle: 'Quick Actions',
    newClaimTitle: 'New Claim Intimation',
    newClaimDesc: 'Start a fresh 9-step voice + camera crop loss report',
    checkStatusTitle: 'Check Existing Claim Status',
    checkStatusDesc: 'View claims submitted from this device',
    freshIntakeTitle: 'Fresh Claim Intake',
    freshIntakeDesc:
      'Database starts clean. KhetSaathi asks your name first, fills all 9 checklist items step by step, and lets you attach crop photos or live video.',
    savedClaimsCountLabel: 'Saved Claims on Device',
    voiceAssistantTitle: 'KhetSaathi Voice Assistant',
    activePromptTitle: 'Active audio prompt',
    interruptAgent: 'Interrupt Agent',
    continueNudge: 'Ask Next Question',
    toolCallsTitle: 'Verified Tool Calls',
    noToolCallsYet: 'Tool calls will appear here as your details are recorded.',
    checklistTitle: 'Claim Verification Checklist (10 Steps)',
    backHome: 'Home',
    startMicPrompt: 'Tap the microphone to connect — KhetSaathi will ask your name first.',
    stopSession: 'End Session',
    tapToSpeak: 'Tap Mic to Start',
    existingClaimsHeading: 'Submitted Claims',
    noExistingClaims: 'No claims filed yet. Start a New Claim Intimation to submit your first claim.',
    clearClaims: 'Clear Database',
    mediaModalContinueBtn: 'Proceed to Step 10 (Final Readback)',
    closeModal: 'Close',
    mediaTitle: 'Live Crop Damage Photo (Required) & Video',
    mediaHint: 'Take at least 1 live photo of the damaged crop via Live Camera before filing your claim. You can also record video or attach files.',
    livePhotoRequiredNotice: 'Mandatory before filing: Please capture at least 1 live photo of the damaged crop using Live Camera.',
    livePhotoVerifiedNotice: 'Mandatory live crop damage photo captured.',
    uploadMediaBtn: 'Add Photo / Video',
    liveCameraBtn: 'Live Camera',
    takePhotoBtn: 'Take Photo',
    recordVideoBtn: 'Record Video',
    stopVideoBtn: 'Stop Recording',
    closeCameraBtn: 'Close Camera',
  },
  hi: {
    homeGreeting: 'नमस्ते, किसान मित्र',
    homeSubtitle: 'नई सूचना की शुरुआत आपका नाम पूछकर होगी और हर जानकारी नई भरी जाएगी।',
    talkToKhetSaathi: 'खेतसाथी से बात करें',
    talkSubtext: 'आवाज़ से फसल नुकसान की सूचना देने के लिए दबाएं',
    quickActionsTitle: 'त्वरित सेवाएँ',
    newClaimTitle: 'New Claim Intimation',
    newClaimDesc: 'आवाज़ और फोटो/वीडियो के साथ नया दावा दर्ज करें',
    checkStatusTitle: 'Check Existing Claim Status',
    checkStatusDesc: 'इस डिवाइस से दर्ज किए गए दावों की स्थिति देखें',
    freshIntakeTitle: 'नया दावा पंजीकरण',
    freshIntakeDesc:
      'डेटाबेस साफ़ है। खेतसाथी पहले आपका नाम पूछेगा, सभी 9 चरण क्रम से भरेगा और आप फसल की फोटो या लाइव वीडियो भी जोड़ सकते हैं।',
    savedClaimsCountLabel: 'इस डिवाइस पर दर्ज दावे',
    voiceAssistantTitle: 'खेतसाथी वॉइस असिस्टेंट',
    activePromptTitle: 'Active audio prompt',
    interruptAgent: 'Interrupt Agent',
    continueNudge: 'अगला सवाल पूछें',
    toolCallsTitle: 'रिकॉर्ड किए गए टूल कॉल्स',
    noToolCallsYet: 'जैसे-जैसे आप जानकारी बताएँगे, टूल कॉल्स यहाँ दिखेंगे।',
    checklistTitle: 'दावा सत्यापन चेकलिस्ट (10 चरण)',
    backHome: 'होम',
    startMicPrompt: 'बात शुरू करने के लिए माइक दबाएं — खेतसाथी पहले आपका नाम पूछेगा।',
    stopSession: 'सत्र समाप्त करें',
    tapToSpeak: 'माइक दबाएं',
    existingClaimsHeading: 'दर्ज किए गए दावे',
    noExistingClaims: 'अभी कोई दावा दर्ज नहीं है। नया दावा दर्ज करने के लिए "New Claim Intimation" चुनें।',
    clearClaims: 'डेटाबेस साफ़ करें',
    mediaModalContinueBtn: 'चरण 10 (अंतिम पुष्टि) पर जाएँ',
    closeModal: 'बंद करें',
    mediaTitle: 'क्षतिग्रस्त फसल की लाइव फोटो (अनिवार्य) व वीडियो',
    mediaHint: 'दावा दर्ज करने से पहले लाइव कैमरा से खराब फसल की कम से कम 1 लाइव फोटो लेना अनिवार्य है। आप वीडियो भी जोड़ सकते हैं।',
    livePhotoRequiredNotice: 'दावा दर्ज करने से पहले अनिवार्य: कृपया लाइव कैमरा से खराब फसल की कम से कम 1 लाइव फोटो खींचें।',
    livePhotoVerifiedNotice: 'खराब फसल की अनिवार्य लाइव फोटो प्राप्त हो गई है।',
    uploadMediaBtn: 'फोटो / वीडियो जोड़ें',
    liveCameraBtn: 'लाइव कैमरा',
    takePhotoBtn: 'फोटो खींचें',
    recordVideoBtn: 'वीडियो रिकॉर्ड करें',
    stopVideoBtn: 'रिकॉर्डिंग रोकें',
    closeCameraBtn: 'कैमरा बंद करें',
  },
  mr: {
    homeGreeting: 'नमस्कार, शेतकरी मित्र',
    homeSubtitle: 'नवीन तक्रार तुमचे नाव विचारून सुरू होईल आणि प्रत्येक माहिती नव्याने भरली जाईल.',
    talkToKhetSaathi: 'खेतसाथीशी बोला',
    talkSubtext: 'आवाजाने पीक नुकसानीची तक्रार नोंदवण्यासाठी दाबा',
    quickActionsTitle: 'त्वरित कृती',
    newClaimTitle: 'New Claim Intimation',
    newClaimDesc: 'आवाज आणि फोटो/व्हिडिओसह नवीन नुकसान नोंदवा',
    checkStatusTitle: 'Check Existing Claim Status',
    checkStatusDesc: 'या डिव्हाइसवरून नोंदवलेल्या दाव्यांची स्थिती पहा',
    freshIntakeTitle: 'नवीन दावा नोंदणी',
    freshIntakeDesc:
      'डेटाबेस रिकामा आहे. खेतसाथी प्रथम तुमचे नाव विचारेल, सर्व 9 टप्पे क्रमाने भरेल आणि तुम्ही पिकाचा फोटो किंवा लाइव्ह व्हिडिओ जोडू शकता.',
    savedClaimsCountLabel: 'या डिव्हाइसवर नोंदवलेले दावे',
    voiceAssistantTitle: 'खेतसाथी व्हॉइस असिस्टंट',
    activePromptTitle: 'Active audio prompt',
    interruptAgent: 'Interrupt Agent',
    continueNudge: 'पुढील प्रश्न विचारा',
    toolCallsTitle: 'नोंदवलेले टूल कॉल्स',
    noToolCallsYet: 'तुम्ही माहिती सांगाल तसे टूल कॉल्स येथे दिसतील.',
    checklistTitle: 'दावा पडताळणी यादी (10 टप्पे)',
    backHome: 'मुख्यपृष्ठ',
    startMicPrompt: 'बोलणे सुरू करण्यासाठी माइक दाबा — खेतसाथी प्रथम तुमचे नाव विचारेल.',
    stopSession: 'सत्र बंद करा',
    tapToSpeak: 'माइक दाबा',
    existingClaimsHeading: 'नोंदवलेले दावे',
    noExistingClaims: 'अद्याप कोणताही दावा नोंदवलेला नाही. नवीन दावा नोंदवण्यासाठी "New Claim Intimation" निवडा.',
    clearClaims: 'डेटाबेस रिकामा करा',
    mediaModalContinueBtn: 'टप्पा 10 (अंतिम संमती) कडे जा',
    closeModal: 'बंद करा',
    mediaTitle: 'नुकसान झालेल्या पिकाचा लाइव्ह फोटो (अनिवार्य) व व्हिडिओ',
    mediaHint: 'दावा नोंदवण्यापूर्वी लाइव्ह कॅमेराने नुकसान झालेल्या पिकाचा किमान 1 लाइव्ह फोटो काढणे अनिवार्य आहे. तुम्ही व्हिडिओही जोडू शकता.',
    livePhotoRequiredNotice: 'दावा नोंदवण्यापूर्वी आवश्यक: कृपया लाइव्ह कॅमेराने नुकसान झालेल्या पिकाचा किमान 1 लाइव्ह फोटो काढा.',
    livePhotoVerifiedNotice: 'नुकसान झालेल्या पिकाचा अनिवार्य लाइव्ह फोटो नोंदवला गेला आहे.',
    uploadMediaBtn: 'फोटो / व्हिडिओ जोडा',
    liveCameraBtn: 'लाइव्ह कॅमेरा',
    takePhotoBtn: 'फोटो काढा',
    recordVideoBtn: 'व्हिडिओ रेकॉर्ड करा',
    stopVideoBtn: 'रेकॉर्डिंग थांबवा',
    closeCameraBtn: 'कॅमेरा बंद करा',
  },
};
