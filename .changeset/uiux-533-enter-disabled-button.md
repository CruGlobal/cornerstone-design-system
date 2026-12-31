---
'@cruglobal/cornerstone-components': minor
---

Breaking: Enter in a Cornerstone text field or slider, and `autosubmit` on `cs-otp-input`, now do nothing when the form's first submit button is disabled. With no submit button, a form's only text field now sends it even beside other controls, such as a `cs-select`, and a slider never does. To stop a send, cancel the Enter `keydown`, or `cs-complete` for `autosubmit`.
