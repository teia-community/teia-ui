import Button from '@atoms/button/Button'
import { get } from 'lodash'
import { Fragment, memo, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { FormFields } from './FormFields'
import { useMintStore } from '@context/mintStore'
import styles from '@style'

function Form({ fields, defaultValues, children, onSubmit, onReset }) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useFormContext()
  // Fields keep their own copy of the value: mount them anew when clearing
  const [clearCount, setClearCount] = useState(0)

  return (
    <form style={{ width: '100%' }} onSubmit={handleSubmit(onSubmit)}>
      {fields.map((f) => {
        const key = `${f.name}-${clearCount}`
        const value = f.watch ? watch(f.name) : null
        // `hint`: gets `watch`, returns a text to show below the field
        const hint = f.hint?.(watch)
        const field = (
          <Fragment key={key}>
            <FormFields
              register={register}
              value={value}
              control={control}
              field={{
                ...f,
                defaultValue: defaultValues?.[f.name],
              }}
              error={get(errors, f.name)}
            />
            {hint && (
              <p role="status" className={styles.hint}>
                {hint}
              </p>
            )}
          </Fragment>
        )
        // `tour`: data-tour target for this field (see components/tour)
        return f.tour ? (
          <div
            key={key}
            data-tour={f.tour}
            // checkbox labels are full width blocks: hug the label instead
            style={f.type === 'checkbox' ? { width: 'fit-content' } : undefined}
          >
            {field}
          </div>
        ) : (
          field
        )
      })}
      {children}
      <Button
        onClick={
          () => {
            onReset?.()
            // `defaultValues` still holds the values from before the reset
            reset(useMintStore.getState())
            setClearCount((n) => n + 1)
          }
          /*reset*/
        }
        type="button"
        className={styles.clear_fields}
      >
        Clear Fields
      </Button>

      <Button
        fit
        shadow_box
        // Fields that are no longer shown keep their old error
        disabled={fields.some((f) => get(errors, f.name))}
        data-tour="mint-submit"
      >
        Submit
      </Button>
    </form>
  )
}

export default memo(Form)
