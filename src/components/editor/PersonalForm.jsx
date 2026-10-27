import { Input } from '../ui'

export default function PersonalForm({ personal, onChange }) {
  const field = (key) => ({
    value: personal[key] ?? '',
    onChange: (event) => onChange({ [key]: event.target.value }),
  })

  return (
    <div className="grid grid-cols-2 gap-3">
      <Input
        className="col-span-2"
        label="Full name"
        placeholder="Jordan Lee"
        autoComplete="name"
        {...field('name')}
      />
      <Input
        className="col-span-2"
        label="Professional title"
        placeholder="Senior Software Engineer"
        {...field('title')}
      />
      <Input
        label="Email"
        type="email"
        placeholder="jordan@example.com"
        autoComplete="email"
        {...field('email')}
      />
      <Input label="Phone" placeholder="+1 (415) 555-0142" {...field('phone')} />
      <Input
        className="col-span-2"
        label="Location"
        placeholder="San Francisco, CA"
        {...field('location')}
      />
      <Input label="Website" placeholder="jordanlee.dev" {...field('website')} />
      <Input label="LinkedIn" placeholder="linkedin.com/in/jordanlee" {...field('linkedin')} />
      <Input
        className="col-span-2"
        label="GitHub"
        placeholder="github.com/jordanlee"
        {...field('github')}
      />
    </div>
  )
}
