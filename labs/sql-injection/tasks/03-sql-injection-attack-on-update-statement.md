If a SQL injection vulnerability happens to an UPDATE statement, the damage will be more severe, because attackers can use the vulnerability to modify databases. In our Employee Management application, there is an Edit Profile page that allows employees to update their profile information, including nickname, email, address, phone number, and password. To go to this page, employees need to log in first.

When employees update their information through the Edit Profile page, the following SQL UPDATE query will be executed. The PHP code implemented in the `unsafe_edit_backend.php` file is used to update the employee's profile information. The PHP file is located in the `/var/www/SQL_Injection` directory.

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

As shown in the Edit Profile page, employees can only update their nicknames, emails, addresses, phone numbers, and passwords; they are not authorized to change their salaries. Assume that you (Alice) are a disgruntled employee, and your boss Boby did not increase your salary this year. You want to increase your own salary by exploiting the SQL injection vulnerability in the Edit Profile page. Please demonstrate how you can achieve that. We assume that you do know that salaries are stored in a column called `salary`.

### Task 3.2: Modify other people's salary

After increasing your own salary, you decide to punish your boss Boby. You want to reduce his salary to 1 dollar. Please demonstrate how you can achieve that.

### Task 3.3: Modify other people's password

After changing Boby's salary, you are still disgruntled, so you want to change Boby's password to something that you know, and then you can log into his account and do further damage. Please demonstrate how you can achieve that. You need to demonstrate that you can successfully log into Boby's account using the new password. One thing worth mentioning here is that the database stores the hash value of passwords instead of the plaintext password string. You can again look at the `unsafe_edit_backend.php` code to see how the password is being stored. It uses the SHA1 hash function to generate the hash value of the password.

> **Differs from SEED:** SEED shows a picture of the Edit Profile page; WebSeed leaves it out, since the page itself is in the Browser tab. SEED's text names the folder `/var/www/SQLInjection` in one place; it is `/var/www/SQL_Injection`.

> **Check:** the Check reads the lab's log of the Edit Profile and login pages. It shows each subtask as done or not yet, and passes when all three are done. It counts only changes that a request to the Edit Profile page made, for an employee who had logged in: your own salary changed (3.1), and, by someone other than Boby, Boby's salary set to 1 (3.2) and Boby's password changed (3.3). For 3.3, someone must then log in as Boby with the new password. A change made with `mysql` alone does not count.
