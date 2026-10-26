Can someone look at GradeScale? I keep a section's grades in it, and I've stopped trusting what it shows me.

A student scored exactly 60 on the only assignment recorded so far, and the gradebook marked her as Failing. Sixty is supposed to be the passing line, so a score right on it should count as passing, not just scores above it. I also noticed a grade came out looking wrong on a student with a single 19.99 essay score. Her final grade showed 19.98 instead of matching the essay itself exactly.

Excusing an assignment has its own problem. I excused a student's missed quiz, which correctly stopped its zero from counting against her, but her overall grade still dropped afterward instead of holding steady. Excusing something should take its weight out of the average entirely, not just zero out its score.

The header bar at the top of the page is fixed in place, which would be fine, except the "Add Student" form sits directly underneath it instead of below it, so the name field and half the button are hidden until you scroll in a weird way to see them. The form should sit clear of the header, not tucked behind it.

Withdrawing a student updates their record just fine, but the label next to their name on screen still says "Active" until I reload the page, when it should flip to "Withdrawn" right away. Deleting a student does nothing no matter how many times I click the button, when it should remove them from the roster, and my mouse has been double-clicking on its own lately, which is how I found out that hitting "Add" for a new assignment logs it twice instead of once.

There's an "Archived Students" section now for bringing a removed student back, and I tested it on one who already had a full grade history on record. Restoring her wiped every assignment I'd entered. Her card came back completely blank, like she'd never turned anything in at all, when restoring should have brought back her full history exactly as it was before she was archived. I also tried adding a brand new student using the exact name of one already active on the roster, expecting it to stop me, and it just let me add her anyway, so now we've got two students who look completely identical on screen. It should have refused the addition and told me that name was already taken. The same thing happened trying to restore an old archived student after a newer student had already taken her name back. It brought the old one back anyway instead of telling me the name was in use, and it should have refused the restore the same way it should refuse a duplicate name anywhere else.

<img src="/app/problem_assets/broken.png" alt="the fixed header covering the Add Student form" width="900" />

<img src="/app/problem_assets/target.png" alt="the Add Student form correctly positioned below the header" width="900" />
