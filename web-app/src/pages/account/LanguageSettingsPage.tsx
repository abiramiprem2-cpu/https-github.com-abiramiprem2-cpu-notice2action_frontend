import { useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { Badge, Card, CardContent, PageHeader } from '@/components/ui';
import { useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';
import type { LanguageCode } from '@/types';
import { getStoredItem, setStoredItem, STORAGE_KEYS } from '@/utils';

interface LanguageOption {
  code: LanguageCode;
  englishName: string;
  nativeName: string;
  sampleHeading: string;
  sampleCaption: string;
}

const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    sampleHeading: 'Turn Documents Into Actions',
    sampleCaption: 'Plain-language notice summaries, extracted deadlines, and automated task reminders.',
  },
  {
    code: 'ta',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    sampleHeading: 'ஆவணங்களை உடனடி செயல்களாக மாற்றுங்கள்',
    sampleCaption: 'அறிவிப்பு சுருக்கங்கள், முக்கிய காலக்கெடு மற்றும் AI எளிய விளக்கம் (EN / தமிழ் ஆதரவு).',
  },
  {
    code: 'ml',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    sampleHeading: 'രേഖകൾ പ്രവർത്തനങ്ങളാക്കി മാറ്റുക',
    sampleCaption: 'അറിയിപ്പുകളുടെ ലളിതമായ സംഗ്രഹവും സമയപരിധികളും വേഗത്തിൽ പരിശോധിക്കുക.',
  },
  {
    code: 'te',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    sampleHeading: 'పత్రాలను చర్యలుగా మార్చండి',
    sampleCaption: 'నోటీసుల సారాంశం, గడువు తేదీలు మరియు టాస్క్ రిమైండర్లను సులభంగా పొందండి.',
  },
  {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    sampleHeading: 'दस्तावेज़ों को कार्यों में बदलें',
    sampleCaption: 'नोटिस का सरल सारांश, अंतिम तिथि और स्मार्ट रिमाइंडर तुरंत प्राप्त करें।',
  },
  {
    code: 'kn',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    sampleHeading: 'ದಾಖಲೆಗಳನ್ನು ಕ್ರಿಯೆಗಳನ್ನಾಗಿ ಪರಿವರ್ತಿಸಿ',
    sampleCaption: 'ಸೂಚನೆಗಳ ಸಾರಾಂಶ, ಗಡುವು ದಿನಾಂಕಗಳು ಮತ್ತು ಕಾರ್ಯ ಜ್ಞಾಪನೆಗಳನ್ನು ಪಡೆಯಿರಿ.',
  },
];

export function LanguageSettingsPage() {
  const toast = useToast();
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(() =>
    getStoredItem<LanguageCode>(STORAGE_KEYS.LANGUAGE_PREFERENCE, 'en')
  );

  const activeOption =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0];

  const handleSelectLanguage = (opt: LanguageOption) => {
    setSelectedLang(opt.code);
    setStoredItem(STORAGE_KEYS.LANGUAGE_PREFERENCE, opt.code);
    toast.success(`Language preference set to ${opt.englishName}`);
  };

  return (
    <div className="space-y-6 animate-n2a-fade">
      <PageHeader
        eyebrow="Localization"
        title="Language Settings"
        description="Choose your preferred workspace and notice explanation language across Notice2Action."
        backTo={ROUTES.SETTINGS}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card padding="none">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {SUPPORTED_LANGUAGES.map((opt) => {
                const isSelected = opt.code === selectedLang;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleSelectLanguage(opt)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          isSelected
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {opt.englishName}
                      </p>
                      {opt.nativeName !== opt.englishName && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {opt.nativeName}
                        </p>
                      )}
                    </div>

                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isSelected && <Check size={14} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardContent className="mt-0 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Globe size={16} className="text-blue-600 dark:text-blue-400" />
                  Selected Preview
                </span>
                <Badge variant="primary">{activeOption.englishName}</Badge>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {activeOption.sampleHeading}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeOption.sampleCaption}
                </p>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Note: Notice AI Analysis includes full bilingual English / தமிழ் toggle directly on notice summaries; general UI chrome remains English across other regional selections unless translated per screen.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="mt-0 flex items-center gap-3">
              <BrandLogo size="sm" showWordmark={false} />
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Notice2Action Web • v1.0.0
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Turn Documents Into Actions
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
