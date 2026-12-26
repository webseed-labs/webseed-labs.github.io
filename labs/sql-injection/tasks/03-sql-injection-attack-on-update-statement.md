SQL injection in an UPDATE statement does more damage, because the attacker can change the database. The application's Edit Profile page lets an employee who has logged in update their nickname, email, address, phone number and password. When they save it, `unsafe_edit_backend.php`, in `/var/www/SQL_Injection`, runs this UPDATE query:

```php
$hashed_pwd = sha1($input_pwd);
$sql = "UPDATE credential SET
	nickname='$input_nickname',
	email='$input_email',
	address='$input_address',
	Password='$hashed_pwd',
	PhoneNumber='$input_phonenumber'
	WHERE ID=$id;";
$conn->query($sql);
```

The Edit Profile page ("Alice's Profile Edit", once Alice has logged in) has the fields NickName, Email, Address, Phone Number and Password, and a Save button.

> **Note:** The Edit Profile page is in the Browser tab, after you log in.

### Task 3.1: Modify your own salary

The Edit Profile page does not let employees change their salary. You are Alice, a disgruntled employee: your boss Boby did not raise your salary this year. Log in as Alice (password `seedalice`), and raise your own salary through the SQL injection hole in the Edit Profile page. You know that salaries are in a column called `salary`.

### Task 3.2: Modify other people's salary

Now punish Boby: cut his salary to 1 dollar.

### Task 3.3: Modify other people's password

Still disgruntled, change Boby's password to one you know. Then log in to his account with the new password. The database stores the hash of each password, not the password itself: `unsafe_edit_backend.php` makes it with the SHA1 hash function.

> **Questions:** In each subtask, your input went into one field of the query. How did it change a different column, or a different employee's row?

> **Differs from SEED:** SEED shows a picture of the Edit Profile page; WebSeed leaves it out, since the page itself is in the Browser tab. SEED's text names the folder `/var/www/SQLInjection` in one place; it is `/var/www/SQL_Injection`.

> **Check:** the Check reads the lab's log of the Edit Profile and login pages. It shows each subtask as done or not yet, and passes when all three are done. It counts only changes that a request to the Edit Profile page made, for an employee who had logged in: your own salary changed (3.1), and, by someone other than Boby, Boby's salary set to 1 (3.2) and Boby's password changed (3.3). For 3.3, someone must then log in as Boby with the new password. A change made with `mysql` alone does not count.
