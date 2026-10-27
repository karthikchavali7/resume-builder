import { getAccent } from '../../lib/accents'
import BoldTemplate from './templates/BoldTemplate'
import ClassicTemplate from './templates/ClassicTemplate'
import MinimalTemplate from './templates/MinimalTemplate'
import ModernTemplate from './templates/ModernTemplate'
import TechnicalTemplate from './templates/TechnicalTemplate'

const TEMPLATE_COMPONENTS = {
  classic: ClassicTemplate,
  modern: ModernTemplate,
  minimal: MinimalTemplate,
  bold: BoldTemplate,
  technical: TechnicalTemplate,
}

export default function ResumePreview({ resume, templateId, accent, zoom = 0.85 }) {
  const Template = TEMPLATE_COMPONENTS[templateId] ?? ModernTemplate
  const theme = getAccent(accent)

  return (
    <div
      id="resume-page"
      className="resume-page"
      style={{
        zoom,
        '--accent': theme.main,
        '--accent-dark': theme.dark,
        '--accent-soft': theme.soft,
        '--accent-light': theme.light,
      }}
    >
      <Template resume={resume} />
    </div>
  )
}
