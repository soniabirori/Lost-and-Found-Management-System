import { useEffect, useState } from 'react'
import { useMeta } from '../hooks/useMeta'
import Field from './Field'
import Icon from './Icon'

// The report form, shared by "Report an item" and "Edit item".
// Everything here runs in the browser: no backend call until "Submit".
export default function ItemForm({ initial, errors = {}, children, onChange }) {
  const { data: meta } = useMeta()
  const [values, setValues] = useState(() => ({
    type: 'Lost', title: '', category: '', description: '', location: '',
    eventDate: new Date().toISOString().slice(0, 10), ...initial
  }))
  const [preview, setPreview] = useState(initial?.photoUrl || null)
  const [photo, setPhoto] = useState(null)
  const [removePhoto, setRemovePhoto] = useState(false)

  useEffect(() => {
    onChange?.({ ...values, photo, removePhoto })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, photo, removePhoto])

  useEffect(() => () => {
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview)
  }, [preview])

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }))

  function pickPhoto(e) {
    const file = e.target.files?.[0]
    setPhoto(file || null)
    setRemovePhoto(false)
    setPreview(file ? URL.createObjectURL(file) : initial?.photoUrl || null)
  }

  return (
    <>
      <fieldset className="type-toggle">
        <legend>What happened?</legend>
        <label className={values.type === 'Lost' ? 'selected lost' : ''}>
          <input type="radio" name="type" value="Lost" checked={values.type === 'Lost'} onChange={set('type')} />
          <Icon name="lost" /> I lost something
        </label>
        <label className={values.type === 'Found' ? 'selected found' : ''}>
          <input type="radio" name="type" value="Found" checked={values.type === 'Found'} onChange={set('type')} />
          <Icon name="found" /> I found something
        </label>
      </fieldset>

      <div className="grid-2">
        <Field label="Title" id="title" error={errors.title} hint="e.g. Black Samsung phone">
          <input id="title" required minLength={3} maxLength={100} value={values.title} onChange={set('title')} />
        </Field>
        <Field label="Category" id="category" error={errors.category}>
          <select id="category" required value={values.category} onChange={set('category')}>
            <option value="">Choose a category</option>
            {meta?.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Description (optional)" id="description" error={errors.description}
        hint="Colour, brand, marks… Tip for finders: keep one detail back so the owner can prove it's theirs.">
        <textarea id="description" rows={3} maxLength={500} value={values.description} onChange={set('description')} />
      </Field>

      <div className="grid-2">
        <Field label="Where?" id="location" error={errors.location} hint="e.g. Library, 2nd floor">
          <input id="location" required minLength={2} maxLength={150} value={values.location} onChange={set('location')} />
        </Field>
        <Field label={values.type === 'Lost' ? 'Date lost' : 'Date found'} id="eventDate" error={errors.eventDate}
          hint={meta ? 'Within the last 2 years, not in the future' : undefined}>
          <input id="eventDate" type="date" required value={values.eventDate} onChange={set('eventDate')}
            min={meta?.minEventDate} max={meta?.maxEventDate} />
        </Field>
      </div>

      <Field label="Photo (optional, max 5 MB)" id="photo" error={errors.photo}>
        <div className="photo-picker">
          {preview && !removePhoto
            ? <img src={preview} alt="Selected photo preview" />
            : <div className="photo-empty"><Icon name="image" size={28} /></div>}
          <div className="photo-actions">
            <input id="photo" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={pickPhoto} />
            {initial?.photoUrl && !photo && (
              <label className="check">
                <input type="checkbox" checked={removePhoto} onChange={(e) => setRemovePhoto(e.target.checked)} />
                Remove current photo
              </label>
            )}
          </div>
        </div>
      </Field>

      {children}
    </>
  )
}

export function toFormData(values) {
  const form = new FormData()
  form.append('Type', values.type)
  form.append('Title', values.title)
  form.append('Category', values.category)
  form.append('Description', values.description || '')
  form.append('Location', values.location)
  form.append('EventDate', values.eventDate)
  if (values.photo) form.append('Photo', values.photo)
  if (values.removePhoto) form.append('RemovePhoto', 'true')
  return form
}
