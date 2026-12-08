import { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  FileText,
  Mail,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  Skeleton,
  SkeletonCard,
  SkeletonStatCard,
  SkeletonTableRow,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@/components/ui';
import { useTheme, useToast } from '@/hooks';
import { ROUTES } from '@/routes/routeConfig';

const COLOR_SWATCHES = [
  { name: 'Primary Blue', hex: '#2563EB', className: 'bg-blue-600' },
  { name: 'Indigo Accent', hex: '#4F46E5', className: 'bg-indigo-600' },
  { name: 'Navy Anchor', hex: '#0F172A', className: 'bg-slate-900' },
  { name: 'Success Green', hex: '#16A34A', className: 'bg-emerald-600' },
  { name: 'Warning Amber', hex: '#D97706', className: 'bg-amber-600' },
  { name: 'Danger Red', hex: '#DC2626', className: 'bg-red-600' },
  { name: 'AI Violet', hex: '#7C3AED', className: 'bg-violet-600' },
];

const SAMPLE_ROWS = [
  {
    id: '1',
    title: 'Semester Examination Schedule',
    authority: 'Controller of Examinations',
    deadline: '20 Oct 2026 • 5:00 PM',
    priority: 'High',
    status: 'Pending',
  },
  {
    id: '2',
    title: 'Tuition Fee Receipt Clearance',
    authority: 'Finance & Accounts Office',
    deadline: '25 Oct 2026 • 4:00 PM',
    priority: 'Medium',
    status: 'In Progress',
  },
  {
    id: '3',
    title: 'Innovation Week Briefing',
    authority: 'Northbridge College',
    deadline: '28 Oct 2026 • 10:00 AM',
    priority: 'Low',
    status: 'Completed',
  },
];

export function DesignSystemPage() {
  const { mode, setMode } = useTheme();
  const toast = useToast();

  const [tab, setTab] = useState<'all' | 'pending' | 'completed'>('all');
  const [docLock, setDocLock] = useState(true);
  const [showSkeletons, setShowSkeletons] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-8 animate-n2a-scale">
      <PageHeader
        eyebrow="Notice2Action Design System"
        title="UI Foundations & Component Library"
        description="Desktop, tablet, and mobile-adapted design system derived from the Android app branding."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs
              value={mode}
              onChange={setMode}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
            <Link to={ROUTES.LOGIN}>
              <Button variant="outline" size="sm">
                Auth Layout Preview
              </Button>
            </Link>
          </div>
        }
      />

      {/* Brand Colors & Typography */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div>
              <CardTitle>Color Palette</CardTitle>
              <CardDescription>
                Consistent semantic tokens aligned with Notice2Action Light &amp; Dark themes.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COLOR_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
              >
                <div className={`h-10 w-full rounded-lg ${swatch.className}`} />
                <p className="mt-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                  {swatch.name}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {swatch.hex}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Typography Scale</CardTitle>
              <CardDescription>Plus Jakarta Sans headings paired with Inter body copy.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Eyebrow Micro-Label
              </p>
              <p className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                Page Display Heading
              </p>
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">
              Section Card Heading (16px Bold)
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Body text uses crisp 14px Inter for effortless notice reading and action scanning.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Metadata &amp; deadline timestamps (12px Medium)
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Buttons, Badges & Avatars */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Buttons &amp; Actions</CardTitle>
              <CardDescription>Primary, secondary, subtle, outline, ghost, danger, and loading states.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary" leftIcon={<Upload size={15} />}>
                Upload Notice
              </Button>
              <Button variant="secondary" leftIcon={<Plus size={15} />}>
                Create Task
              </Button>
              <Button variant="subtle">Subtle Action</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger" leftIcon={<Trash2 size={15} />}>
                Delete
              </Button>
              <Button variant="primary" isLoading>
                Saving
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large CTA</Button>
              <Button size="icon" variant="outline" aria-label="Reminders">
                <Bell size={16} />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Badges, Tabs, Switch &amp; Avatars</CardTitle>
              <CardDescription>Priority indicators, document categories, and interactive controls.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" dot>
                Academic
              </Badge>
              <Badge variant="indigo">Admin</Badge>
              <Badge variant="success" icon={<Check size={12} />}>
                OCR Verified
              </Badge>
              <Badge variant="warning" dot>
                Medium Priority
              </Badge>
              <Badge variant="danger" dot>
                High Priority
              </Badge>
              <Badge variant="ai">AI Q&amp;A</Badge>
              <Badge variant="neutral">General</Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <SegmentedTabs
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'all', label: 'All', count: 8 },
                  { value: 'pending', label: 'Pending', count: 5 },
                  { value: 'completed', label: 'Completed', count: 3 },
                ]}
              />
              <div className="flex items-center gap-2">
                <Avatar name="Maya Chen" size="xs" />
                <Avatar name="Abirami" size="sm" />
                <Avatar name="Sharmin" size="md" />
              </div>
            </div>

            <Switch
              checked={docLock}
              onChange={setDocLock}
              label="Keep as Important / Financial File"
              description="Protect sensitive notice details behind PIN & OTP verification"
            />
          </CardContent>
        </Card>
      </section>

      {/* Form Inputs */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Form Inputs &amp; Validation States</CardTitle>
            <CardDescription>Inputs with icons, password visibility toggle, selects, and error messages.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input label="Search Notices" placeholder="Search title or authority..." leftIcon={<Search size={16} />} />
          <Input label="Email Address" type="email" placeholder="maya.chen@northbridge.edu" leftIcon={<Mail size={16} />} />
          <Input
            label="Password"
            type="password"
            defaultValue="secret123"
            helperText="Minimum 6 characters"
          />
          <Select label="Category" defaultValue="Academic">
            <option value="Academic">Academic</option>
            <option value="Financial">Financial</option>
            <option value="Examination">Examination</option>
            <option value="General">General</option>
          </Select>
          <Input
            label="Error Example"
            defaultValue="invalid-email"
            error="Please enter a valid email address"
          />
          <Textarea label="Task Notes" placeholder="Add action instructions or checklist notes..." rows={2} />
        </CardContent>
      </Card>

      {/* Desktop Data Table + Skeletons */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
              Desktop Data Table &amp; Loading Skeletons
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Structured table layouts for desktop/tablet browsers with responsive overflow.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSkeletons((prev) => !prev)}
          >
            {showSkeletons ? 'Show Live Data' : 'Preview Loading Skeletons'}
          </Button>
        </div>

        {showSkeletons ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <SkeletonStatCard />
              <SkeletonStatCard />
              <SkeletonStatCard />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
            </div>
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Notice Title</TableHead>
                  <TableHead>Issuing Authority</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Status</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                <SkeletonTableRow columns={4} />
                <SkeletonTableRow columns={4} />
                <SkeletonTableRow columns={4} />
              </TableBody>
            </Table>
            <Skeleton className="h-3 w-40" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <tr>
                <TableHead>Notice Title</TableHead>
                <TableHead>Issuing Authority</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {SAMPLE_ROWS.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                    <span className="inline-flex items-center gap-2">
                      <FileText size={15} className="text-blue-600" />
                      {row.title}
                    </span>
                  </TableCell>
                  <TableCell>{row.authority}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <Calendar size={13} className="text-slate-400" />
                      {row.deadline}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.priority === 'High'
                          ? 'danger'
                          : row.priority === 'Medium'
                          ? 'warning'
                          : 'success'
                      }
                      dot
                    >
                      {row.priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === 'Completed'
                          ? 'success'
                          : row.status === 'In Progress'
                          ? 'primary'
                          : 'neutral'
                      }
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      {/* Dialogs, Toasts & Empty State */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Dialogs &amp; Toast Notifications</CardTitle>
              <CardDescription>
                Trigger interactive modals, confirmation dialogs, and toast alerts.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button variant="primary" onClick={() => setDialogOpen(true)}>
              Open Modal Dialog
            </Button>
            <Button variant="danger" onClick={() => setConfirmOpen(true)}>
              Open Confirm Dialog
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.success('Document saved and tasks synced.', 'Success')}
            >
              Success Toast
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.warning('Deadline is due tomorrow at 5:00 PM.', 'Reminder')}
            >
              Warning Toast
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.error('Unable to verify OTP code.', 'Verification Failed')}
            >
              Error Toast
            </Button>
          </CardContent>
          <CardFooter>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Press Escape or click backdrop to close dialogs.
            </span>
          </CardFooter>
        </Card>

        <EmptyState
          icon={<FileText size={24} />}
          title="No Documents Uploaded Yet"
          description="Upload or scan an official notice, bill, or timetable to extract deadlines and action items."
          action={
            <Button variant="primary" size="sm" leftIcon={<Upload size={14} />}>
              Upload Notice
            </Button>
          }
        />
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Add Custom Reminder"
        subtitle="Example accessible dialog shell"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setDialogOpen(false);
                toast.success('Demo dialog confirmed!');
              }}
            >
              Save Reminder
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Reminder Title" placeholder="Submit project proposal" />
          <Input label="Schedule" placeholder="20 Oct 2026 • 9:00 AM" />
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          toast.info('Delete confirmation triggered.');
        }}
        title="Delete Notice Document?"
        description="This action permanently removes the notice and its extracted metadata from your workspace."
        confirmLabel="Delete Notice"
        variant="danger"
      />
    </div>
  );
}
