import { askForNotices, useNoticeState } from '@/watch/notices'
import { Bell } from './icons'

/** Asks for the notices of the browser, or says what the person answered before. */
export function Notices() {
  const notices = useNoticeState()
  return (
    <>
      {notices === 'default' && (
        <button type="button" className="quiet" onClick={askForNotices}>
          <Bell />
          <span className="toolText">Notify me</span>
        </button>
      )}
      {notices === 'granted' && (
        <p className="toolNote">
          <Bell />
          <span className="toolText">Notices are on</span>
        </p>
      )}
      {notices === 'denied' && (
        <p className="toolNote">
          <Bell />
          <span className="toolText">Notices are blocked in the browser</span>
        </p>
      )}
    </>
  )
}
